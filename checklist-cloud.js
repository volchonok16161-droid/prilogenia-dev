/* Cloud persistence for checklist drafts and photo attachments.
 * Local editing remains available offline; changes are queued when Supabase auth is ready.
 */
(function (w) {
  "use strict";
  if (w.TMHChecklistCloud) return;

  const BUCKET = "checklist-photos";
  const DB_NAME = "checklist_photos_db";
  const DB_STORE = "photos";
  const pending = new Map();
  let dbPromise = null;
  let suppressStorageHook = false;

  function auth() { return w.TMHAuth || null; }
  async function context() {
    const ready = w.TMHAuthReady;
    if (ready && typeof ready.then === "function") await ready;
    const a = auth();
    if (!a || !a.client || !a.profile) throw new Error("Сначала войдите в аккаунт.");
    const p = a.profile;
    if (!p.center_id || !p.user_id) {
      throw new Error("Сохранение чек-листа доступно сотруднику конкретного ГЦ.");
    }
    return { client: a.client, profile: p };
  }

  function openPhotoDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!w.indexedDB) return resolve(null);
      const req = w.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function readLocalPhotos(storageKey) {
    const db = await openPhotoDb();
    if (!db) return [];
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const store = tx.objectStore(DB_STORE);
      const keysReq = store.getAllKeys();
      const valsReq = store.getAll();
      tx.oncomplete = () => {
        const prefix = storageKey + "::";
        const out = [];
        (keysReq.result || []).forEach((key, i) => {
          const k = String(key);
          if (!k.startsWith(prefix) || typeof valsReq.result[i] !== "string") return;
          const rest = k.slice(prefix.length);
          const cut = rest.indexOf("::");
          if (cut < 1) return;
          out.push({ key: k, itemId: rest.slice(0, cut), field: rest.slice(cut + 2), dataUrl: valsReq.result[i] });
        });
        resolve(out);
      };
      tx.onerror = () => reject(tx.error);
    });
  }

  function dataUrlBlob(dataUrl) {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
    if (!match) throw new Error("Не удалось распознать формат фотографии.");
    const raw = w.atob(match[2]);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return { blob: new Blob([bytes], { type: match[1] }), mime: match[1] };
  }

  function safePart(value) {
    return String(value || "item").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "item";
  }

  async function uploadPhotos(client, centerId, recordId, storageKey, revision) {
    const photos = await readLocalPhotos(storageKey);
    const paths = [];
    try {
      for (const photo of photos) {
        const parsed = dataUrlBlob(photo.dataUrl);
        const ext = parsed.mime === "image/png" ? "png" : (parsed.mime === "image/webp" ? "webp" : "jpg");
        if (!w.crypto || typeof w.crypto.randomUUID !== "function") {
          throw new Error("Браузер не поддерживает безопасную генерацию идентификаторов фотографий.");
        }
        const fileId = w.crypto.randomUUID();
        const path = centerId + "/" + recordId + "/" + String(revision) + "/" + fileId;
        const { error } = await client.storage.from(BUCKET).upload(path, parsed.blob, {
          contentType: parsed.mime, upsert: false, cacheControl: "3600"
        });
        if (error) throw error;
        paths.push({ key: photo.key, path: path });
      }
      return paths;
    } catch (error) {
      const uploaded = paths.map(item => item.path);
      if (uploaded.length) {
        try { await client.storage.from(BUCKET).remove(uploaded); }
        catch (cleanupError) { error.cleanupError = cleanupError; }
      }
      throw error;
    }
  }

  function countProgress(state) {
    const values = state && state.values && typeof state.values === "object" ? state.values : {};
    let total = 0, answered = 0;
    Object.keys(values).forEach(id => {
      const row = values[id];
      if (!row || typeof row !== "object") return;
      Object.keys(row).forEach(key => {
        if (key.endsWith("_photo")) return;
        total++;
        const value = row[key];
        if (value !== null && value !== undefined && value !== "") answered++;
      });
    });
    return total ? Math.round(answered * 100 / total) : 0;
  }

  function modeFromKey(key) {
    const value = String(key);
    if (value.indexOf("checklist_2es5k_") === 0) return "complex";
    if (value.indexOf("checklist_housings_") === 0) return "housings";
    if (value.indexOf("checklist_tt_") === 0) return "tt";
    if (value.indexOf("checklist_msud_") === 0) return "bi";
    if (value.indexOf("checklist_hydro_") === 0) return "hydro";
    return value.replace(/^checklist_/, "").replace(/_v\d+$/, "");
  }

  function draftKey(profile, mode) {
    return "tmh_cloud_draft:" + profile.user_id + ":" + profile.center_id + ":" + mode;
  }

  async function saveDraft(storageKey, raw) {
    const state = JSON.parse(raw);
    if (!state || !state.general || !state.values) return null;
    const mode = modeFromKey(storageKey);
    if (w.TMHOfflineChecklist && w.TMHOfflineChecklist.isEnabled()) {
      return w.TMHOfflineChecklist.saveCurrent(storageKey, state, mode);
    }
    const { client, profile } = await context();
    const key = draftKey(profile, mode);
    let id = w.localStorage.getItem(key);
    if (!id) {
      id = w.crypto && w.crypto.randomUUID ? w.crypto.randomUUID() :
        (Date.now().toString(16) + "00000000-0000-4000-8000-000000000000").slice(0, 8) + "-0000-4000-8000-000000000000";
      w.localStorage.setItem(key, id);
    }
    const { data: previous } = await client.from("checklist_records").select("photo_paths,revision").eq("id", id).eq("owner_id", profile.user_id).maybeSingle();
    const nextRevision = previous ? Number(previous.revision || 1) + 1 : 1;
    const photoPaths = await uploadPhotos(client, profile.center_id, id, storageKey, nextRevision);
    const keep = new Set(photoPaths.map(item => item.path));
    const obsolete = (previous && previous.photo_paths || []).map(item => item.path).filter(path => path && !keep.has(path));
    const payload = Object.assign({}, state, { _cloud_storage_key: storageKey });
    const row = {
      id, owner_id: profile.user_id, center_id: profile.center_id,
      mode, title: state.general.type || mode,
      series: state.general.type || null,
      loco_number: state.general.number || null,
      status: "draft", percent: countProgress(state),
      payload, photo_paths: photoPaths, revision: nextRevision,
      completed_at: null, updated_at: new Date().toISOString()
    };
    const { error } = await client.from("checklist_records").upsert(row, { onConflict: "id" });
    if (error) {
      const uploaded = photoPaths.map(item => item.path).filter(Boolean);
      if (uploaded.length) {
        try { await client.storage.from(BUCKET).remove(uploaded); }
        catch (cleanupError) { error.cleanupError = cleanupError; }
      }
      throw error;
    }
    if (obsolete.length) {
      const { error: cleanupError } = await client.storage.from(BUCKET).remove(obsolete);
      if (cleanupError && w.console) w.console.warn("[checklist-cloud] Не удалось удалить старые фото:", cleanupError.message);
    }
    return row;
  }

  function queueSave(storageKey, raw) {
    const old = pending.get(storageKey);
    if (old) clearTimeout(old);
    const timer = setTimeout(async () => {
      pending.delete(storageKey);
      try {
        await saveDraft(storageKey, raw);
        if (w.console) w.console.info("[checklist-cloud] Черновик синхронизирован:", storageKey);
      } catch (error) {
        if (w.console) w.console.warn("[checklist-cloud] Синхронизация отложена:", error && error.message);
      }
    }, 1800);
    pending.set(storageKey, timer);
  }

  async function listRecords(options) {
    const { client } = await context();
    let query = client.from("checklist_records").select(
      "id,center_id,owner_id,mode,title,series,loco_number,status,percent,started_at,completed_at,created_at,updated_at"
    ).order("created_at", { ascending: false }).limit((options && options.limit) || 100);
    if (options && options.status) query = query.eq("status", options.status);
    if (options && options.centerId) query = query.eq("center_id", options.centerId);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  async function restoreRecord(id) {
    const { client } = await context();
    const { data, error } = await client.from("checklist_records").select("*").eq("id", id).single();
    if (error) throw error;
    if (data.payload && data.payload.schemaVersion === 1 && data.payload.state &&
        w.TMHOfflineChecklist && w.TMHOfflineChecklist.isEnabled()) {
      const storageKey = data.payload.state._cloud_storage_key;
      if (!storageKey) throw new Error("В облачной записи отсутствует ключ формы для восстановления.");
      const restored = await w.TMHOfflineChecklist.restoreFromCloud(id, storageKey);
      suppressStorageHook = true;
      try {
        w.localStorage.setItem(storageKey, JSON.stringify(restored.state));
        if (data.status === "draft") {
          const p = auth().profile;
          w.localStorage.setItem(draftKey(p, data.mode), data.id);
        }
      } finally {
        suppressStorageHook = false;
      }
      return data;
    }
    const payload = Object.assign({}, data.payload || {});
    const storageKey = payload._cloud_storage_key;
    if (!storageKey) throw new Error("В записи отсутствует ключ формата чек-листа.");
    delete payload._cloud_storage_key;

    const db = await openPhotoDb();
    for (const photo of (data.photo_paths || [])) {
      const { data: file, error: downloadError } = await client.storage.from(BUCKET).download(photo.path);
      if (downloadError) throw downloadError;
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      if (db) await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(dataUrl, photo.key);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    }
    suppressStorageHook = true;
    try {
      w.localStorage.setItem(storageKey, JSON.stringify(payload));
      if (data.status === "draft") {
        const p = auth().profile;
        w.localStorage.setItem(draftKey(p, data.mode), data.id);
      }
    } finally {
      suppressStorageHook = false;
    }
    return data;
  }

  async function completeDraft(storageKey) {
    if (w.TMHOfflineChecklist && w.TMHOfflineChecklist.isEnabled()) {
      return w.TMHOfflineChecklist.completeDraft(storageKey);
    }
    const { client, profile } = await context();
    const mode = modeFromKey(storageKey);
    const key = draftKey(profile, mode);
    const id = w.localStorage.getItem(key);
    if (!id) return null;
    const { data: current, error: readError } = await client.from("checklist_records")
      .select("revision").eq("id", id).eq("owner_id", profile.user_id).maybeSingle();
    if (readError) throw readError;
    if (!current) return null;
    const stamp = new Date().toISOString();
    const { data, error } = await client.from("checklist_records").update({
      status: "completed", completed_at: stamp, updated_at: stamp,
      revision: Number(current.revision || 1) + 1
    }).eq("id", id).eq("owner_id", profile.user_id)
      .eq("revision", Number(current.revision || 1)).select("id").maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Чек-лист изменён в другой сессии. Обновите список перед завершением.");
    w.localStorage.removeItem(key);
    return data;
  }

  async function removeRecord(id) {
    const { client } = await context();
    const { data, error } = await client.from("checklist_records").select("photo_paths").eq("id", id).single();
    if (error) throw error;
    const paths = (data.photo_paths || []).map(x => x.path).filter(Boolean);
    if (paths.length) {
      const { error: storageError } = await client.storage.from(BUCKET).remove(paths);
      if (storageError) throw storageError;
    }
    const { error: deleteError } = await client.from("checklist_records").delete().eq("id", id);
    if (deleteError) throw deleteError;
    return true;
  }

  async function finalize(storageKey) {
    const p = auth() && auth().profile;
    if (!p || (p.role !== "employee" && p.role !== "assistant")) return null;
    await syncNow(storageKey);
    return completeDraft(storageKey);
  }

  function installStorageHook() {
    if (!w.Storage || w.Storage.prototype.__tmhCloudHook) return;
    const original = w.Storage.prototype.setItem;
    Object.defineProperty(w.Storage.prototype, "__tmhCloudHook", { value: true });
    w.Storage.prototype.setItem = function (key, value) {
      const result = original.call(this, key, value);
      if (!suppressStorageHook && this === w.localStorage && /^checklist_/.test(String(key))) {
        try {
          const parsed = JSON.parse(String(value));
          if (parsed && parsed.general && parsed.values) queueSave(String(key), String(value));
        } catch (_) {}
      }
      return result;
    };
  }

  installStorageHook();
  w.TMHChecklistCloud = {
    saveDraft, listRecords, restoreRecord, completeDraft, removeRecord,
    finalize,
    syncNow: async function (storageKey) {
      const raw = w.localStorage.getItem(storageKey);
      return raw ? saveDraft(storageKey, raw) : null;
    }
  };
})(window);
