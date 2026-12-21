import { createOfflineVault } from "./offline-vault.js";
import { createOfflineChecklistRuntime } from "./offline-checklist-runtime.js";

(function installOfflineBridge(w) {
  "use strict";
  if (w.TMHOfflineChecklist) return;

  const PHOTO_DB = "checklist_photos_db";
  const PHOTO_STORE = "photos";
  let runtime = null;
  let vault = null;
  let activeUserId = null;
  let enabling = null;

  function uuid() {
    if (!w.crypto?.randomUUID) throw new Error("Браузер не поддерживает безопасные UUID.");
    return w.crypto.randomUUID();
  }
  function modeFromKey(key) {
    const value = String(key || "");
    if (value.startsWith("checklist_2es5k_")) return "complex";
    if (value.startsWith("checklist_housings_")) return "housings";
    if (value.startsWith("checklist_tt_")) return "tt";
    if (value.startsWith("checklist_msud_")) return "bi";
    if (value.startsWith("checklist_hydro_")) return "hydro";
    const custom = value.match(/^checklist_(k_[a-z0-9_-]{1,100})/i);
    return custom ? custom[1] : value.replace(/^checklist_/, "").replace(/_v\d+$/, "");
  }
  function openPhotoDb() {
    return new Promise((resolve, reject) => {
      if (!w.indexedDB) return resolve(null);
      const req = w.indexedDB.open(PHOTO_DB, 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Не удалось открыть локальное хранилище фотографий."));
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(PHOTO_STORE)) req.result.createObjectStore(PHOTO_STORE);
      };
    });
  }
  async function withLocalPhotos(storageKey, state) {
    const copy = structuredClone(state);
    const db = await openPhotoDb();
    if (!db) return copy;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE, "readonly");
      const store = tx.objectStore(PHOTO_STORE);
      const keys = store.getAllKeys();
      const values = store.getAll();
      tx.oncomplete = () => {
        const prefix = storageKey + "::";
        (keys.result || []).forEach((rawKey, index) => {
          const key = String(rawKey);
          const dataUrl = values.result?.[index];
          if (!key.startsWith(prefix) || typeof dataUrl !== "string") return;
          const rest = key.slice(prefix.length);
          const split = rest.indexOf("::");
          if (split < 1) return;
          const itemId = rest.slice(0, split);
          const field = rest.slice(split + 2);
          if (!/_photo$/i.test(field)) return;
          if (!copy.values[itemId] || typeof copy.values[itemId] !== "object") copy.values[itemId] = {};
          copy.values[itemId][field] = dataUrl;
        });
        resolve(copy);
      };
      tx.onerror = () => reject(tx.error || new Error("Не удалось прочитать локальные фотографии."));
    });
  }
  async function storeRestoredPhotos(storageKey, state) {
    if (!storageKey || !state?.values || typeof state.values !== "object") return;
    const db = await openPhotoDb();
    if (!db) return;
    const writes = [];
    for (const [itemId, values] of Object.entries(state.values)) {
      if (!values || typeof values !== "object") continue;
      for (const [field, dataUrl] of Object.entries(values)) {
        if (!/_photo$/i.test(field) || typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) continue;
        const key = storageKey + "::" + itemId + "::" + field;
        writes.push(new Promise((resolve, reject) => {
          const tx = db.transaction(PHOTO_STORE, "readwrite");
          tx.objectStore(PHOTO_STORE).put(dataUrl, key);
          tx.oncomplete = resolve;
          tx.onerror = () => reject(tx.error || new Error("Не удалось сохранить восстановленную фотографию."));
        }));
        delete values[field];
      }
    }
    await Promise.all(writes);
  }

  function requireRuntime() {
    if (!runtime || !activeUserId) throw new Error("Защищённое офлайн-хранилище ещё не включено.");
    return runtime;
  }

  async function enable() {
    if (runtime) return status();
    if (enabling) return enabling;
    enabling = (async () => {
      await w.TMHAuthReady;
      const auth = w.TMHAuth;
      if (!auth || typeof auth.getCurrentIdentity !== "function") throw new Error("Модуль авторизации не готов.");
      const identity = await auth.getCurrentIdentity();
      if (identity?.error || !identity?.user?.id ||
          !["employee", "assistant"].includes(identity?.profile?.role) ||
          !identity?.profile?.center_id) {
        throw new Error("Офлайн-синхронизация доступна сотрудникам с активным доступом к ГЦ.");
      }
      activeUserId = identity.user.id.toLowerCase();
      vault = createOfflineVault();
      const unlocked = await vault.session.setupDeviceKeyAfterVerifiedOnlineLogin(identity);
      runtime = createOfflineChecklistRuntime({
        authApi: auth,
        userId: activeUserId,
        unlockedVault: unlocked.vault,
      });
      await runtime.database.setMeta("offline:cloud-sync-enabled:" + activeUserId, true);
      await runtime.start();
      w.dispatchEvent(new CustomEvent("tmh-offline-status-changed"));
      return status();
    })();
    try { return await enabling; }
    catch (error) {
      runtime?.dispose?.();
      runtime = null; vault = null; activeUserId = null;
      throw error;
    } finally { enabling = null; }
  }

  async function saveCurrent(storageKey, state, explicitMode) {
    const rt = requireRuntime();
    // Local encrypted saves must continue when the network is unavailable.
    // The active in-memory profile is the account context established at enable().
    const profile = w.TMHAuth?.profile;
    if (!profile || profile.user_id?.toLowerCase() !== activeUserId ||
        !["employee", "assistant"].includes(profile.role)) {
      throw new Error("Учётная запись изменилась. Повторно войдите в систему.");
    }
    if (typeof storageKey !== "string" || !storageKey.startsWith("checklist_")) return null;
    if (!state?.general || !state?.values) return null;
    const mode = explicitMode || modeFromKey(storageKey);
    const snapshot = await withLocalPhotos(storageKey, state);
    snapshot._cloud_storage_key = storageKey;
    const mapKey = "offline:legacy-instance:" + activeUserId + ":" + encodeURIComponent(storageKey);
    let instanceId = await rt.database.getMeta(mapKey);
    if (!instanceId) instanceId = await rt.database.putMetaIfAbsent(mapKey, uuid());
    const existing = await rt.instances.load(instanceId);
    if (existing) return rt.instances.save(instanceId, mode, snapshot);
    return rt.instances.createReserved(instanceId, mode, snapshot);
  }

  async function restoreFromCloud(id, storageKey) {
    const rt = requireRuntime();
    const row = await rt.cloudSync.get(id);
    const mode = row?.mode || row?.equipment_type;
    const state = row?.payload?.state;
    if (!state || typeof state !== "object" || !mode) throw new Error("Облачная запись не содержит корректного чек-листа.");
    const hydrated = await rt.photoSync.restoreState({
      state: structuredClone(state),
      checklistId: row.id,
      manifest: Array.isArray(row.photoManifest) ? row.photoManifest : [],
    });
    const targetStorageKey = storageKey || hydrated.state._cloud_storage_key || null;
    await storeRestoredPhotos(targetStorageKey, hydrated.state);
    delete hydrated.state._cloud_storage_key;
    await rt.database.setMeta("cloud-state:" + activeUserId + ":" + row.id, {
      revision: Number(row.revision),
      photoManifest: Array.isArray(row.photoManifest) ? row.photoManifest : [],
      syncedAt: row.updated_at || new Date().toISOString(),
      snapshotUpdatedAt: row.updated_at || new Date().toISOString(),
    });
    const existing = await rt.instances.load(row.id);
    const result = existing
      ? await rt.instances.save(row.id, mode, hydrated.state, { localOnly: true })
      : await rt.instances.createRestored(row.id, mode, hydrated.state);
    if (targetStorageKey) {
      const mapKey = "offline:legacy-instance:" + activeUserId + ":" + encodeURIComponent(targetStorageKey);
      await rt.database.setMeta(mapKey, row.id);
    }
    return { row, result, state: hydrated.state };
  }

  async function syncNow() {
    const rt = requireRuntime();
    return rt.runner.syncPending({ userId: activeUserId, limit: 50 });
  }
  async function completeDraft(storageKey) {
    const rt = requireRuntime();
    const mapKey = "offline:legacy-instance:" + activeUserId + ":" + encodeURIComponent(storageKey);
    const id = await rt.database.getMeta(mapKey);
    if (!id) return null;
    await syncNow();
    const current = await rt.cloudSync.get(id);
    if (current.status === "completed") return current;
    const completed = await rt.cloudSync.complete(id, current.revision);
    await rt.database.setMeta("cloud-state:" + activeUserId + ":" + id, {
      revision: Number(completed.revision),
      photoManifest: Array.isArray(completed.photoManifest) ? completed.photoManifest : [],
      syncedAt: completed.updated_at || new Date().toISOString(),
      snapshotUpdatedAt: completed.updated_at || new Date().toISOString(),
    });
    const profile = w.TMHAuth?.profile;
    const mode = modeFromKey(storageKey);
    if (profile?.center_id) {
      w.localStorage.removeItem("tmh_cloud_draft:" + activeUserId + ":" + profile.center_id + ":" + mode);
    }
    return completed;
  }
  async function list() { return requireRuntime().instances.list(); }
  async function status() {
    if (!runtime) return { enabled: false, status: "disabled", pendingCount: 0, conflictCount: 0 };
    const sync = await runtime.store.getSyncStatus();
    return { enabled: true, userId: activeUserId, ...sync };
  }
  async function disable() {
    if (!runtime) return status();
    await runtime.database.setMeta("offline:cloud-sync-enabled:" + activeUserId, false);
    runtime.dispose();
    runtime = null; vault = null; activeUserId = null;
    w.dispatchEvent(new CustomEvent("tmh-offline-status-changed"));
    return status();
  }

  w.TMHOfflineChecklist = Object.freeze({ enable, disable, saveCurrent, restoreFromCloud, syncNow, completeDraft, list, status, isEnabled: () => !!runtime });
  w.addEventListener("tmh-auth-context-changed", async () => {
    if (!runtime) return;
    try {
      const identity = await w.TMHAuth?.getCurrentIdentity?.();
      if (identity?.error || identity?.user?.id?.toLowerCase() !== activeUserId) {
        runtime.dispose(); runtime = null; vault = null; activeUserId = null;
        w.dispatchEvent(new CustomEvent("tmh-offline-status-changed"));
      }
    } catch (_) {
      runtime.dispose(); runtime = null; vault = null; activeUserId = null;
      w.dispatchEvent(new CustomEvent("tmh-offline-status-changed"));
    }
  });
})(window);
