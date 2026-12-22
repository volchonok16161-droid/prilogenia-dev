// Shared Supabase Auth client for the checklist application.
// This file is loaded by the parent page and same-origin srcdoc checklists.
// Only the publishable key belongs here; never add a service_role/secret key.
import { createOfflineVault } from "./offline-vault.js";
import { createFleetMileage } from "./checklist-fleet-mileage.js";
import { createOfflineChecklistStore } from "./offline-checklist-store.js";
import { createOfflineSyncRunner } from "./offline-sync-runner.js";
import { mapOfflineChecklistOperation, createOfflineChecklistOperationMapper } from "./offline-cloud-mapper.js";
import { createCloudSync } from "./supabase-cloud-sync.js";
import { createChecklistPhotoSync } from "./supabase-cloud-photos.js";
import { createOfflineSyncCoordinator } from "./offline-sync-coordinator.js";
import { createOfflineChecklistInstances } from "./offline-checklist-instances.js";

const SUPABASE_URL = "https://ykxowcpaukjyelndrweg.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_qY09ExvWLh4DDR2Y0aO3sA_kJJEfk7N";
const STORAGE_KEY = "tmh-supabase-auth-reset-20261211";
// A device-local owner pointer survives transient Supabase session cache loss.
// This is an owner selector, never a proof of server authentication.
const OFFLINE_OWNER_KEY = "tmh-offline-verified-owner-reset-20261211";

// The parent page owns one shared offline vault factory; embedded checklist
// runtimes access it through parent.TMHAuth without opening separate databases.
// Start a clean device vault after the explicitly requested reset.
const offlineVault = createOfflineVault({database:{dbName:"tmh-offline-vault-reset-20261211"}});
try {
 const resetKey="tmh-reset-cleaned-20261211";
 if(globalThis.localStorage?.getItem(resetKey)!=="true"){
  const oldKeys=[];
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&(/^(?:checklist_(?:2es5k_v1|housings_v4|hydro_v1|tt_v1|msud_v1|custom_k_[a-z0-9_-]+_v1))(?:::user:.*)?$/i.test(k)||k.startsWith("tmh_test_fleet_mileage_v1:")||["tmh-supabase-auth-v1","tmh-offline-verified-owner-v1","tmh-offline-logout-requested"].includes(k)))oldKeys.push(k);}
  oldKeys.forEach(k=>localStorage.removeItem(k));
  localStorage.setItem(resetKey,"true");
  // Old tabs may hold the old DB open; the new namespace is independent.
  const removal=globalThis.indexedDB?.deleteDatabase("tmh-offline-vault");
  if(removal)removal.onblocked=()=>console.warn("Закройте старые вкладки для физической очистки прежней локальной базы");
 }
}catch(e){console.warn("Очистка старого локального хранилища",e);}
const fleetMileage=createFleetMileage({
 storage:globalThis.localStorage,getClient:()=>getSupabaseClient(),
 onChange(uid){try{window.dispatchEvent(new CustomEvent("tmh-mileage-updated",{detail:{userId:uid}}));}catch{}}
});
async function refreshFleetMileage(identity,force=false){
 const uid=identity?.user?.id;
 if(!uid||identity?.error||identity?.offline||!identity?.profile||globalThis.navigator?.onLine===false)return false;
 return fleetMileage.refresh(uid,{force,getDelivery:(u,c,o)=>offlineVault.database.getSaveDelivery(u,c,o)});
}
let activeOfflineIdentity = null;
// A deliberate offline logout must not be undone by the cached-device fallback.
let offlineLogoutRequested = false;
let activeOfflineVault = null;
let activeOfflineUserId = null;
let offlineChecklistStore = null;
let offlineChecklistInstances = null;
let offlineChecklistInstancesUserId = null;
let offlineChecklistInstancesVault = null;
let offlineSyncCoordinator = null;
let offlineSyncStatus = Object.freeze({ status: "locked" });
let internalAuthStateSubscription = null;

function clearActiveOfflineContext() {
  const coordinator = offlineSyncCoordinator;
  offlineSyncCoordinator = null;
  try { coordinator?.stop(); } catch {}
  activeOfflineIdentity = null;
  activeOfflineVault = null;
  activeOfflineUserId = null;
  offlineChecklistStore = null;
  offlineChecklistInstances = null;
  offlineChecklistInstancesUserId = null;
  offlineChecklistInstancesVault = null;
  offlineSyncStatus = Object.freeze({ status: "locked" });
}

function handleCrossTabAuthState(event, session) {
  const nextUserId = typeof session?.user?.id === "string"
    ? session.user.id.toLowerCase()
    : null;
  // A transient offline refresh can emit SIGNED_OUT even though the device owner
  // has not requested logout. The explicit durable logout flag is checked again
  // before any offline identity is restored.
  if (event === "SIGNED_OUT") {
    if (globalThis.navigator?.onLine === false && !offlineLogoutRequested) return;
    clearActiveOfflineContext();
    return;
  }
  if (activeOfflineUserId && nextUserId && nextUserId !== activeOfflineUserId) {
    clearActiveOfflineContext();
  }
}

function getPersistedAuthUserId() {
  try {
    const stored = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || "null");
    const userId = stored?.user?.id || stored?.currentSession?.user?.id ||
      stored?.session?.user?.id || stored?.data?.session?.user?.id;
    return typeof userId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)
      ? userId.toLowerCase()
      : null;
  } catch {
    return null;
  }
}

function isCustomChecklistStorageId(id) {
  return /^checklist_custom_k_[a-z0-9_-]+_v1::user:[0-9a-f-]{36}$/i.test(String(id));
}

async function readCustomChecklistSnapshot(id) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!userId || !vault) return null;
  const row = await offlineVault.database.getRecord(id, userId);
  assertActiveOfflineContext(userId, vault);
  if (!row || row.kind !== "checklist-snapshot") return null;
  const snapshot = await vault.decrypt(row.encrypted);
  assertActiveOfflineContext(userId, vault);
  return snapshot;
}

function getChecklistMode(storageId) {
  const modes = {
    checklist_2es5k_v1: "complex",
    checklist_housings_v4: "housings",
    checklist_tt_v1: "tt",
    checklist_msud_v1: "bi",
    checklist_hydro_v1: "hydro",
  };
  const baseId = String(storageId).split("::user:")[0];
  const customMatch = /^checklist_custom_(k_[a-z0-9_-]+)_v1$/i.exec(baseId);
  const mode = modes[baseId] || (customMatch && customMatch[1]);
  if (!mode) {
    const error = new Error("Этот пользовательский режим пока не поддерживает облачную синхронизацию");
    error.code = "UNSUPPORTED_CHECKLIST_MODE";
    throw error;
  }
  return mode;
}

function assertActiveOfflineContext(userId, vault) {
  if (!userId || !vault || activeOfflineUserId !== userId || activeOfflineVault !== vault) {
    const error = new Error("Учётная запись изменилась во время сохранения. Данные сохранены в исходном профиле; повторите действие после входа.");
    error.code = "AUTH_CONTEXT_CHANGED";
    throw error;
  }
}

function ensureOfflineSync() {
  if (!activeOfflineVault || !activeOfflineUserId) throw new Error("Офлайн-хранилище не разблокировано");
  if (!offlineChecklistStore) {
    offlineChecklistStore = createOfflineChecklistStore({
      database: offlineVault.database, vault: activeOfflineVault, userId: activeOfflineUserId,
    });
  }
  if (!offlineSyncCoordinator) {
    const cloudSync = createCloudSync(api);
    const photoSync = createChecklistPhotoSync({ authApi: api });
    const mapOperation = createOfflineChecklistOperationMapper({ photoSync });
    const runner = createOfflineSyncRunner({
      authApi: api, database: offlineVault.database, vault: activeOfflineVault,
      cloudSync, mapOperation,
    });
    const syncOwner = activeOfflineUserId, syncVault = activeOfflineVault;
    offlineSyncCoordinator = createOfflineSyncCoordinator({
      authApi: api, syncRunner: runner,
      onStatus(status) {
        if (activeOfflineUserId !== syncOwner || activeOfflineVault !== syncVault) return;
        offlineSyncStatus = Object.freeze({ ...status });
        if(status.synced>0||status.mileageRejected>0)void api.refreshFleetMileage(true);
        try {
          window.dispatchEvent(new CustomEvent("tmh-offline-sync-status", { detail: offlineSyncStatus }));
        } catch {}
      },
    });
  }
  return offlineChecklistStore;
}

// Keep the checklist shell bootable when the device is offline. Supabase JS is
// loaded only when a real cloud/auth operation is requested; device-key offline recovery
// and the local checklist never depend on the external esm.sh host.
let client = null;
let clientPromise = null;
const authStateListeners = new Map();

function attachAuthStateListeners() {
  if (!client) return;
  for (const [callback, entry] of authStateListeners) {
    if (entry.subscription) continue;
    try {
      const result = client.auth.onAuthStateChange(callback);
      entry.subscription = result?.data?.subscription || null;
    } catch (error) {
      console.warn("Supabase auth listener could not be attached yet", error);
    }
  }
}

async function getSupabaseClient() {
  if (client) return client;
  if (!clientPromise) {
    clientPromise = import("https://esm.sh/@supabase/supabase-js@2.118.0")
      .then(({ createClient }) => {
        client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          global:{headers:{'X-Client-Info':'tmh-test-mileage-v1 tmh-reset-20261211'}},
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storageKey: STORAGE_KEY,
          },
        });
        const authState = client.auth.onAuthStateChange(handleCrossTabAuthState);
        internalAuthStateSubscription = authState?.data?.subscription || null;
        attachAuthStateListeners();
        return client;
      })
      .catch((error) => {
        clientPromise = null;
        throw error;
      });
  }
  return clientPromise;
}

function subscribeAuthState(callback) {
  const entry = { subscription: null };
  authStateListeners.set(callback, entry);
  if (client) attachAuthStateListeners();
  return {
    data: {
      subscription: {
        unsubscribe() {
          try { entry.subscription?.unsubscribe(); } catch {}
          authStateListeners.delete(callback);
        },
      },
    },
  };
}

const ALLOWED_ROLES = new Set(["employee", "assistant", "admin", "developer"]);

async function getProfileWithRetry(user, attempts = 2) {
  let result;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    result = await getProfileForUser(user);
    if (!result.error || result.reason !== "profile_query_failed" || attempt + 1 >= attempts) {
      return result;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return result;
}

async function getProfileForUser(user) {
  if (!user?.id) return { profile: null, error: new Error("Сессия не найдена"), reason: "missing_user" };

  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) return { profile: null, error, reason: "profile_query_failed" };
  if (!data || !ALLOWED_ROLES.has(data.role)) {
    return { profile: null, error: new Error("Для аккаунта не назначена допустимая роль"), reason: "profile_not_authorized" };
  }

  return { profile: data, error: null };
}

async function getCurrentIdentity() {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) return { user: null, profile: null, error: error || null };

  const result = await getProfileWithRetry(data.user);
  if (result.error) {
    // Keep the Auth session on transient profile-query failures; revoke only when
    // the profile is confirmed missing or its role is not allowed.
    if (result.reason === "profile_not_authorized") {
      await supabase.auth.signOut({ scope: "local" });
      return { user: null, profile: null, error: result.error };
    }
    return { user: data.user, profile: null, error: result.error };
  }

  return { user: data.user, profile: result.profile, error: null };
}

async function activateDeviceVault(identity) {
  if (!identity?.user?.id || !identity?.profile?.id ||
      identity.user.id !== identity.profile.id || !ALLOWED_ROLES.has(identity.profile.role)) {
    throw new Error("A verified online account is required to initialize this device");
  }

  // Verify durable storage before exposing the vault as unlocked. This keeps
  // failed or partial IndexedDB enrollment retryable on the next auth check.
  const setup = await offlineVault.session.setupDeviceKeyAfterVerifiedOnlineLogin(identity);
  const verifiedSession = await getCurrentIdentity();
  if (verifiedSession?.error || verifiedSession?.user?.id !== setup.userId ||
      verifiedSession?.profile?.id !== setup.userId) {
    const error = new Error("The Supabase account changed while preparing local storage");
    error.code = "AUTH_REQUIRED";
    throw error;
  }
  const safeIdentity = {
    user: { id: identity.user.id, email: identity.user.email || "" },
    profile: {
      id: identity.profile.id,
      display_name: identity.profile.display_name || "",
      role: identity.profile.role,
    },
  };
  const encryptedIdentity = await setup.vault.encrypt(safeIdentity);
  await offlineVault.database.setMeta("offline:identity:" + setup.userId, encryptedIdentity);

  const storedIdentity = await offlineVault.database.getMeta("offline:identity:" + setup.userId);
  if (!storedIdentity) throw new Error("Encrypted offline identity was not persisted");
  const deviceUnlock = await offlineVault.session.unlockDeviceKey(setup.userId);
  const verifiedIdentity = await deviceUnlock.vault.decrypt(storedIdentity);
  if (verifiedIdentity?.user?.id !== setup.userId ||
      verifiedIdentity?.profile?.id !== setup.userId ||
      !ALLOWED_ROLES.has(verifiedIdentity?.profile?.role)) {
    throw new Error("Persisted offline identity failed verification");
  }

  await offlineVault.database.setMeta("offline:last-user-id", setup.userId);
  await offlineVault.database.setMeta("offline:cloud-sync-enabled:" + setup.userId, true);

  const finalSession = await getCurrentIdentity();
  if (finalSession?.error || finalSession?.user?.id !== setup.userId ||
      finalSession?.profile?.id !== setup.userId) {
    const error = new Error("The Supabase account changed before local storage activation");
    error.code = "AUTH_REQUIRED";
    throw error;
  }
  // Only a fully verified online login may update this local owner binding.
  try { globalThis.localStorage?.setItem(OFFLINE_OWNER_KEY, setup.userId); } catch {}
  activeOfflineVault = deviceUnlock.vault;
  activeOfflineUserId = setup.userId;
  activeOfflineIdentity = null;
  offlineChecklistStore = null;
  offlineSyncCoordinator?.stop();
  offlineSyncCoordinator = null;
  ensureOfflineSync();
  void offlineSyncCoordinator.start();
  return { userId: setup.userId, ready: true };
}

const NAMED_LOGIN_EMAILS = new Map([
  ["цгиспл-карасук", "cgspl-karasuk@accounts.invalid"],
  ["цгиспл-тимашевск", "cgspl-timashevsk@accounts.invalid"],
]);

async function resolveLoginEmail(identifier) {
  const normalized = String(identifier || "").trim().normalize("NFC").toLowerCase();
  if (normalized.includes("@")) return normalized;
  if (!normalized) return "";
  // These named accounts are provisioned by account-admin with fixed internal
  // Auth emails. Resolve them before the generic deterministic username mapping.
  const namedEmail = NAMED_LOGIN_EMAILS.get(normalized);
  if (namedEmail) return namedEmail;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return "u" + hash.slice(0, 63) + "@accounts.invalid";
}

async function signIn(email, password) {
  clearActiveOfflineContext();
  const normalizedEmail = await resolveLoginEmail(email);
  if (!normalizedEmail || !password) {
    return { user: null, profile: null, error: new Error("Введите логин/email и пароль") };
  }

  let data = null;
  let error = null;
  let supabase = null;
  try {
    supabase = await getSupabaseClient();
    const response = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: String(password),
    });
    data = response?.data || null;
    error = response?.error || null;
  } catch (authError) {
    error = authError;
  }

  if (error || !data?.user) {
    return { user: null, profile: null, error: error || new Error("Не удалось выполнить вход") };
  }

  const result = await getProfileWithRetry(data.user);
  if (result.error) {
    if (result.reason === "profile_not_authorized") {
      await supabase.auth.signOut({ scope: "local" });
      return { user: null, profile: null, error: result.error };
    }
    // signIn succeeded; preserve the session so a transient profile lookup
    // failure can be retried without asking the user to enter credentials again.
    return { user: data.user, profile: null, error: result.error };
  }

  offlineLogoutRequested = false;
  await offlineVault.database.setMeta("offline:logout-requested", false);
  try { globalThis.localStorage?.removeItem("tmh-offline-logout-requested"); } catch {}
  let offlineSetupError = null;
  try { await activateDeviceVault({ user: data.user, profile: result.profile }); }
  catch (vaultError) {
    offlineSetupError = vaultError;
    console.warn("Device offline storage could not be initialized", vaultError);
  }
  return { user: data.user, profile: result.profile, error: null, offlineSetupError };
}

async function getCachedOfflineIdentity(cause) {
  // Explicit logout wins over automatic device-key recovery. Only a deliberate
  // fresh online login or device-key recovery may activate the offline identity again.
  if (offlineLogoutRequested) return null;
  try {
    if (globalThis.localStorage?.getItem("tmh-offline-logout-requested") === "true") return null;
  } catch {}
  try {
    if (await offlineVault.database.getMeta("offline:logout-requested") === true) return null;
  } catch { return null; }
  let reportedOffline = globalThis.__TMH_CONNECTION_MODE === "offline";
  try {
    reportedOffline = reportedOffline ||
      globalThis.parent?.__TMH_CONNECTION_MODE === "offline" ||
      globalThis.document?.getElementById("tmhConnectionBadge")?.dataset?.mode === "offline" ||
      globalThis.parent?.document?.getElementById("tmhConnectionBadge")?.dataset?.mode === "offline";
  } catch {}
  const networkFailure = reportedOffline ||
    globalThis.navigator?.onLine === false ||
    cause?.name === "AuthRetryableFetchError" ||
    cause?.name === "AuthUnknownError" ||
    cause instanceof TypeError ||
    cause?.status === 0 ||
    /fetch|network|offline|timeout|connection|failed to load|load failed/i.test(String(cause?.message || cause || ""));
  if (!networkFailure) return null;
  // Recover the owner from a server-verified device binding if Supabase has
  // dropped its local session while disconnected. A different persisted account
  // always wins over the binding; never open another user's encrypted records.
  const sessionUserId = getPersistedAuthUserId();
  let boundUserId = null;
  try { boundUserId = globalThis.localStorage?.getItem(OFFLINE_OWNER_KEY) || null; } catch {}
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (boundUserId && !uuid.test(boundUserId)) return null;
  if (sessionUserId && boundUserId && sessionUserId !== boundUserId.toLowerCase()) return null;
  const userId = sessionUserId || boundUserId?.toLowerCase();
  if (!userId) return null;
  try {
    const unlocked = await offlineVault.session.unlockDeviceKey(userId);
    if (unlocked?.userId !== userId) return null;
    const encryptedIdentity = await offlineVault.database.getMeta("offline:identity:" + userId);
    if (!encryptedIdentity) return null;
    const identity = await unlocked.vault.decrypt(encryptedIdentity);
    if (identity?.user?.id !== userId ||
        identity?.profile?.id !== userId ||
        !ALLOWED_ROLES.has(identity?.profile?.role)) return null;

    // Logout or account switching may happen while IndexedDB and WebCrypto are
    // pending. Re-check every authority immediately before publishing the vault;
    // fail closed if the durable logout marker cannot be read.
    const logoutRequestedInDatabase = await offlineVault.database.getMeta("offline:logout-requested");
    let logoutRequestedInStorage = false;
    try {
      logoutRequestedInStorage =
        globalThis.localStorage?.getItem("tmh-offline-logout-requested") === "true";
    } catch { logoutRequestedInStorage = true; }
    if (offlineLogoutRequested || logoutRequestedInStorage ||
        logoutRequestedInDatabase === true ||
        (getPersistedAuthUserId() && getPersistedAuthUserId() !== userId) ||
        (globalThis.localStorage?.getItem(OFFLINE_OWNER_KEY) || "").toLowerCase() !== userId) {
      return null;
    }

    activeOfflineVault = unlocked.vault;
    activeOfflineUserId = unlocked.userId;
    activeOfflineIdentity = Object.freeze({
      user: Object.freeze(identity.user),
      profile: Object.freeze({ ...identity.profile }),
      mode: "offline-local-unlock",
      supabaseAuthenticated: false,
    });
    offlineChecklistStore = null;
    offlineSyncCoordinator?.stop();
    offlineSyncCoordinator = null;
    ensureOfflineSync();
    void offlineSyncCoordinator.start();
    return activeOfflineIdentity;
  } catch (error) {
    console.warn("Could not unlock device-bound offline storage", error);
    return null;
  }
}

async function saveOfflineChecklist(id, snapshot) {
  if (!activeOfflineVault || !activeOfflineUserId) throw new Error("Офлайн-хранилище не разблокировано");
  if (typeof id !== "string" || !id) throw new TypeError("Checklist storage id is required");
  const baseId = String(id).split("::user:")[0];
  if (isCustomChecklistStorageId(id) || ["checklist_2es5k_v1", "checklist_housings_v4", "checklist_tt_v1", "checklist_msud_v1", "checklist_hydro_v1"].includes(baseId)) {
    return saveOfflineChecklistForActiveInstance(id, snapshot);
  }
  const userId = activeOfflineUserId;
  const vault = activeOfflineVault;
  const localEncrypted = await vault.encrypt(snapshot);
  assertActiveOfflineContext(userId, vault);
  await offlineVault.database.putRecord({ id, userId, kind: "checklist-snapshot", encrypted: localEncrypted });
  assertActiveOfflineContext(userId, vault);
  const cloudEnabled = await offlineVault.database.getMeta("offline:cloud-sync-enabled:" + userId);
  assertActiveOfflineContext(userId, vault);
  if (cloudEnabled !== true) {
    return { saved: true, encrypted: true, queued: false, status: "local-only", userId, id };
  }
  try {
    const store = ensureOfflineSync();
    const mode = getChecklistMode(id);
    const mappingKey = "offline:cloud-id:" + userId + ":" + id;
    let cloudId = await offlineVault.database.getMeta(mappingKey);
    if (!cloudId) { cloudId = crypto.randomUUID(); await offlineVault.database.setMeta(mappingKey, cloudId); }
    const cloudState = await offlineVault.database.getCloudState(userId, cloudId);
    assertActiveOfflineContext(userId, vault);
    const { buildOfflineCloudEnvelope } = await import("./offline-checklist-schema.js");
    assertActiveOfflineContext(userId, vault);
    const envelope = buildOfflineCloudEnvelope({
      mode, state: snapshot, cloudId,
      ...(cloudState?.revision ? { expectedRevision: cloudState.revision } : {}),
    });
    assertActiveOfflineContext(userId, vault);
    const result = await store.saveChecklist({
      id, value: envelope, operation: cloudState?.revision ? "update" : "create",
      entityId: cloudId, kind: "checklist-snapshot",
    });
    if (activeOfflineUserId === userId && activeOfflineVault === vault &&
        globalThis.navigator?.onLine !== false && offlineSyncCoordinator) void offlineSyncCoordinator.syncNow();
    return { saved: true, encrypted: true, queued: true, userId, id, cloudId, ...result };
  } catch (syncError) {
    console.warn("Cloud sync queue unavailable; encrypted local snapshot was retained", syncError);
    return { saved: true, encrypted: true, queued: false, status: "local-only",
      syncDeferred: true, syncError: syncError?.message || "Cloud sync could not be queued", userId, id };
  }
}

// Migrate old constructor drafts locally, without creating an unsolicited cloud copy.
async function migrateCustomSnapshot(storageId) {
  if (!isCustomChecklistStorageId(storageId)) return;
  const userId=activeOfflineUserId,vault=activeOfflineVault;
  if (!userId||!vault||!storageId.endsWith("::user:"+userId)) return;
  const marker="offline:custom-instance-migration:"+userId+":"+storageId;
  if (await offlineVault.database.getMeta(marker)) return;
  const snapshot=await readCustomChecklistSnapshot(storageId);
  if (!snapshot) return;
  assertActiveOfflineContext(userId,vault);
  const instanceId=await offlineVault.database.putMetaIfAbsent(marker+":id",crypto.randomUUID());
  const instances=await getOfflineChecklistInstances();
  if (!await instances.load(instanceId)) {
    try { await instances.save(instanceId,getChecklistMode(storageId),snapshot,{create:true,localOnly:true}); }
    catch(error) { if (!await instances.load(instanceId)) throw error; }
  }
  assertActiveOfflineContext(userId,vault);
  await offlineVault.database.putMetaIfAbsent(activeInstanceMetaKey(storageId,userId),instanceId);
  await offlineVault.database.setMeta(marker,true);
}

async function saveOfflineChecklistForActiveInstance(id, snapshot) {
  if (!activeOfflineVault || !activeOfflineUserId) throw new Error("Офлайн-хранилище не разблокировано");
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  const mode = getChecklistMode(id);
  await migrateCustomSnapshot(id);
  assertActiveOfflineContext(userId,vault);
  const key = activeInstanceMetaKey(id, userId);
  const instances = await getOfflineChecklistInstances();
  assertActiveOfflineContext(userId, vault);
  let instanceId = await offlineVault.database.getMeta(key);
  assertActiveOfflineContext(userId, vault);
  // A planned form always saves into its own instance, even when another tab
  // has changed the active instance of the same equipment mode.
  if(snapshot?.__tmhPlanAssignment){
    const planned=snapshot.__tmhPlanAssignment;
    instanceId=planned.checklistId;
    if(typeof instanceId!=="string"||!await instances.load(instanceId))throw Error("Не найден отдельный черновик назначения");
    assertActiveOfflineContext(userId,vault);
  }
  let result;
  // Initial render and mode selection must not create an empty inspection.
  if (!instanceId && !snapshot?.__tmhPlanAssignment && (!String(snapshot?.general?.type || "").trim() || !String(snapshot?.general?.number || "").trim())) {
    return { saved: false, queued: false, status: "not-started", id, userId };
  }
  if (instanceId) result = await instances.save(instanceId, mode, snapshot);
  else {
    result = await instances.create(mode, snapshot);
    instanceId = result.instanceId;
    assertActiveOfflineContext(userId, vault);
    await offlineVault.database.setMeta(key, instanceId);
  }
  assertActiveOfflineContext(userId, vault);
  fleetMileage.remember(userId,snapshot,{...result,instanceId});
  requestOfflineSyncAfterInstanceSave(result, userId, vault);
  return { ...result, id, instanceId, userId };
}
function activeInstanceMetaKey(storageId, userId = activeOfflineUserId) {
  const mode = getChecklistMode(storageId);
  return "offline:active-instance:" + userId + ":" + mode;
}

async function activateOfflineChecklistInstance(storageId, instanceId) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!vault || !userId) throw new Error("Офлайн-хранилище не разблокировано");
  const mode = getChecklistMode(storageId);
  const instance = await loadOfflineChecklistInstance(instanceId);
  assertActiveOfflineContext(userId, vault);
  if (!instance || instance.mode !== mode) throw new Error("Локальный чек-лист не найден или относится к другому режиму");
  await offlineVault.database.setMeta(activeInstanceMetaKey(storageId, userId), instanceId);
  assertActiveOfflineContext(userId, vault);
  return { activated: true, instanceId, mode, userId };
}

async function beginNewOfflineChecklistInstance(storageId) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!vault || !userId) throw new Error("Офлайн-хранилище не разблокировано");
  const mode = getChecklistMode(storageId);
  await migrateCustomSnapshot(storageId);
  assertActiveOfflineContext(userId,vault);
  const key = activeInstanceMetaKey(storageId, userId);
  await offlineVault.database.setMeta(key, null);
  assertActiveOfflineContext(userId, vault);
  return { ready: true, mode, userId };
}

async function getOfflineChecklistInstances() {
  if (!activeOfflineVault || !activeOfflineUserId) throw new Error("Офлайн-хранилище не разблокировано");
  const store = ensureOfflineSync();
  if (!offlineChecklistInstances || offlineChecklistInstancesUserId !== activeOfflineUserId ||
      offlineChecklistInstancesVault !== activeOfflineVault) {
    offlineChecklistInstances = createOfflineChecklistInstances({
      database: offlineVault.database, vault: activeOfflineVault, store, userId: activeOfflineUserId,
    });
    offlineChecklistInstancesUserId = activeOfflineUserId;
    offlineChecklistInstancesVault = activeOfflineVault;
  }
  return offlineChecklistInstances;
}

function requestOfflineSyncAfterInstanceSave(result, expectedUserId = activeOfflineUserId, expectedVault = activeOfflineVault) {
  // Saving is already durable locally. Kick the queue in the background only
  // when this write was queued and the browser currently has a network path.
  // The coordinator performs a fresh Supabase identity/role check before upload.
  if (result?.queued && activeOfflineUserId === expectedUserId && activeOfflineVault === expectedVault &&
      globalThis.navigator?.onLine !== false && offlineSyncCoordinator) {
    void offlineSyncCoordinator.syncNow().catch((error) => {
      console.warn("Offline checklist sync will retry later", error);
    });
  }
  return result;
}


const plannedStartLocks=new Map();
async function openPlannedChecklist(assignmentId){
 if(!Number.isSafeInteger(Number(assignmentId))||Number(assignmentId)<1)throw Error("Некорректное назначение");
 const uid=activeOfflineUserId,vault=activeOfflineVault;
 if(!uid||!vault)throw Error("Войдите онлайн и разблокируйте локальное хранилище");
 const key=uid+":"+assignmentId;
 if(plannedStartLocks.has(key))return plannedStartLocks.get(key);
 const promise=(async()=>{
  const identity=await getCurrentIdentity();
  if(identity?.error||identity?.user?.id!==uid||!["employee","assistant"].includes(identity?.profile?.role))throw Error("Требуется действующий аккаунт сотрудника");
  assertActiveOfflineContext(uid,vault);
  const deviceKey="offline:plan-device:"+uid;
  let device=await offlineVault.database.getMeta(deviceKey);
  if(!device)device=await offlineVault.database.putMetaIfAbsent(deviceKey,globalThis.crypto.randomUUID());
  const client=await getSupabaseClient();
  const {data,error}=await client.rpc("tmh_test_center_plan_start_assignment",{p_assignment:Number(assignmentId),p_device:device});
  if(error)throw Error(error.message);
  assertActiveOfflineContext(uid,vault);
  if(!data?.checklistId||Number(data.assignmentId)!==Number(assignmentId))throw Error("Сервер не подтвердил назначение");
  const instances=await getOfflineChecklistInstances();
  const existing=await instances.load(data.checklistId);
  assertActiveOfflineContext(uid,vault);
  if(existing){
   if(existing.cloudId!==data.checklistId||existing.mode!==data.mode||Number(existing.state?.__tmhPlanAssignment?.id)!==Number(assignmentId))throw Error("Локальная копия не соответствует назначению");
   return {instanceId:existing.instanceId,mode:existing.mode};
  }
  if(data.cloudExists){
   // Restore the exact existing cloud record into this device's encrypted vault.
   // Do not create a new cloud row and do not enqueue an upload during import.
   const restoreApi={getClient:getSupabaseClient,getCurrentIdentity};
   const cloud=createCloudSync(restoreApi);
   const row=await cloud.get(data.checklistId);
   if(!row?.payload?.state||row.payload.mode!==data.mode)throw Error("Облачный чек-лист не содержит подходящего состояния для этого назначения");
   const photoSync=createChecklistPhotoSync({authApi:restoreApi});
   const manifest=Array.isArray(row.payload.photoManifest)?row.payload.photoManifest:(Array.isArray(row.payload.photos)?row.payload.photos:[]);
   const hydrated=await photoSync.restoreState({state:structuredClone(row.payload.state),checklistId:row.id,manifest});
   const restoredState=hydrated.state;
   restoredState.__tmhPlanAssignment={id:Number(assignmentId),checklistId:data.checklistId,series:data.series,number:String(data.number),location:data.location,repair:data.repair};
   assertActiveOfflineContext(uid,vault);
   const imported=await instances.createRestored(data.checklistId,data.mode,restoredState);
   assertActiveOfflineContext(uid,vault);
   if(!imported.saved||imported.cloudId!==data.checklistId)throw Error("Не удалось безопасно сохранить облачный чек-лист на устройстве");
   return {instanceId:imported.instanceId,mode:data.mode,restored:true,revision:row.revision};
  }
  const snapshot={general:{type:data.series,number:String(data.number),date:"",depot:data.depot||"",place:data.location,repair:data.repair,mileage:"",selectedSections:[],selectedTelezhki:[],selectedTypes:[],notice:""},values:{},selected:[],selectedSections:[],changeLog:[],__tmhPlanAssignment:{id:Number(assignmentId),checklistId:data.checklistId,series:data.series,number:String(data.number),location:data.location,repair:data.repair}};
  const result=await instances.createReserved(data.checklistId,data.mode,snapshot);
  assertActiveOfflineContext(uid,vault);
  if(!result.saved)throw Error("Не удалось сохранить отдельный черновик");
  requestOfflineSyncAfterInstanceSave(result,uid,vault);
  return {instanceId:result.instanceId,mode:data.mode};
 })();
 plannedStartLocks.set(key,promise);
 try{return await promise;}finally{if(plannedStartLocks.get(key)===promise)plannedStartLocks.delete(key);}
}
async function createOfflineChecklistInstance(mode, snapshot) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!userId || !vault) throw new Error("Офлайн-хранилище не разблокировано");
  const instances = await getOfflineChecklistInstances();
  assertActiveOfflineContext(userId, vault);
  const result = await instances.create(mode, snapshot);
  assertActiveOfflineContext(userId, vault);
  return requestOfflineSyncAfterInstanceSave(result, userId, vault);
}
async function saveOfflineChecklistInstance(instanceId, mode, snapshot) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!userId || !vault) throw new Error("Офлайн-хранилище не разблокировано");
  const instances = await getOfflineChecklistInstances();
  assertActiveOfflineContext(userId, vault);
  const result = await instances.save(instanceId, mode, snapshot);
  assertActiveOfflineContext(userId, vault);
  return requestOfflineSyncAfterInstanceSave(result, userId, vault);
}
async function loadOfflineChecklistInstance(instanceId) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!userId || !vault) throw new Error("Офлайн-хранилище не разблокировано");
  const instances = await getOfflineChecklistInstances();
  assertActiveOfflineContext(userId, vault);
  const result = await instances.load(instanceId);
  assertActiveOfflineContext(userId, vault);
  return result;
}
// Local-only cleanup: never remove a pending or active inspection.
async function removeLocalChecklistInstance(instanceId, {olderThan30Days=false}={}) {
  const uid=activeOfflineUserId,vault=activeOfflineVault;
  if(!uid||!vault)throw Error("Локальное хранилище не разблокировано");
  const instance=await loadOfflineChecklistInstance(instanceId);
  assertActiveOfflineContext(uid,vault);
  if(!instance||instance.sync!=="synced"||instance.state?.__tmhPlanAssignment)return false;
  const stats=instance.state?.stats||instance.state?.general?.stats;
  const total=Number(stats?.totalFields??stats?.total),filled=Number(stats?.filledTotal??stats?.answered);
  if(Number(stats?.completionPercent)!==100||!Number.isSafeInteger(total)||total<=0||filled!==total)return false;
  return offlineVault.database.removeSyncedInstance({userId:uid,id:"checklist-instance:"+instanceId,entityId:instance.cloudId,updatedAt:instance.updatedAt,mode:instance.mode,cutoff:olderThan30Days?new Date(Date.now()-30*86400000).toISOString():null});
}
async function cleanupLocalChecklistInstances({olderThan30Days=true}={}){
  const instances=await getOfflineChecklistInstances();
  let removed=0;
  for(const entry of await instances.list())if(await removeLocalChecklistInstance(entry.instanceId,{olderThan30Days}))removed++;
  return removed;
}

async function listLocalChecklistCleanupLog() {
  const userId=activeOfflineUserId,vault=activeOfflineVault;
  if(!userId||!vault)throw Error("Локальное хранилище не разблокировано");
  const history=await offlineVault.database.listCleanupLog(userId,20);
  assertActiveOfflineContext(userId,vault);
  return history;
}

async function listOfflineChecklistInstances() {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!userId || !vault) throw new Error("Офлайн-хранилище не разблокировано");
  const legacy=await offlineVault.database.listRecords(userId,"checklist-snapshot");
  for(const row of legacy) if(isCustomChecklistStorageId(row.id)){
    try{await migrateCustomSnapshot(row.id);}catch(error){console.warn("Local constructor draft migration deferred",error);}
  }
  assertActiveOfflineContext(userId,vault);
  const instances = await getOfflineChecklistInstances();
  assertActiveOfflineContext(userId, vault);
  const result = await instances.list();
  assertActiveOfflineContext(userId, vault);
  return result;
}

async function migrateLegacyChecklist(storageId, snapshot, confirmed = false) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!vault || !userId) {
    throw new Error("Сначала разблокируйте офлайн-хранилище после входа в учётную запись");
  }
  getChecklistMode(storageId);
  if (confirmed !== true) throw new Error("Требуется явное подтверждение переноса");
  if (!snapshot || typeof snapshot !== "object" || !snapshot.general || typeof snapshot.general !== "object") {
    throw new TypeError("Некорректный снимок старого чек-листа");
  }
  const store = ensureOfflineSync();
  assertActiveOfflineContext(userId, vault);
  const result = await store.migrateLegacySnapshot({
    id: storageId, legacyValue: snapshot, confirmed: true, kind: "checklist-snapshot",
  });
  assertActiveOfflineContext(userId, vault);
  const imported = await store.readChecklist(storageId);
  assertActiveOfflineContext(userId, vault);
  if (!imported || JSON.stringify(imported.value) !== JSON.stringify(snapshot)) {
    throw new Error("Проверка перенесённой копии не пройдена");
  }
  return { ...result, verified: true, userId };
}

async function enableOfflineCloudSync() {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!vault || !userId) {
    throw new Error("Сначала разблокируйте офлайн-хранилище после входа в учётную запись");
  }
  const identity = await getCurrentIdentity();
  assertActiveOfflineContext(userId, vault);
  if (!identity?.user || identity.user.id !== userId ||
      !identity?.profile || identity.profile.id !== userId || identity.error) {
    const error = new Error("Для включения облачной синхронизации нужен действующий онлайн-вход этого сотрудника");
    error.code = "AUTH_REQUIRED";
    throw error;
  }
  await offlineVault.database.setMeta("offline:cloud-sync-enabled:" + userId, true);
  assertActiveOfflineContext(userId, vault);
  ensureOfflineSync();
  void offlineSyncCoordinator.start();
  return { enabled: true, userId };
}

async function loadOfflineChecklist(id) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!vault || !userId) return null;
  await migrateCustomSnapshot(id);
  const instanceId = await offlineVault.database.getMeta(activeInstanceMetaKey(id, userId));
  assertActiveOfflineContext(userId, vault);
  if (!instanceId) return null;
  const instance = await loadOfflineChecklistInstance(instanceId);
  assertActiveOfflineContext(userId, vault);
  return instance?.state || null;
}

async function hasOfflineChecklist(id) {
  const userId = activeOfflineUserId, vault = activeOfflineVault;
  if (!vault || !userId) return false;
  await migrateCustomSnapshot(id);
  const instanceId = await offlineVault.database.getMeta(activeInstanceMetaKey(id, userId));
  assertActiveOfflineContext(userId, vault);
  if (!instanceId) return false;
  const instance = await loadOfflineChecklistInstance(instanceId);
  assertActiveOfflineContext(userId, vault);
  return Boolean(instance);
}

async function getOfflineIdentity() {
  if (activeOfflineIdentity && globalThis.navigator?.onLine !== false) {
    const offlineUserId = activeOfflineIdentity.user.id;
    try {
      const online = await getCurrentIdentity();
      if (online?.user?.id && online.user.id.toLowerCase() !== offlineUserId.toLowerCase()) {
        clearActiveOfflineContext();
        return online;
      }
      if (!online?.error && !online?.user) {
        clearActiveOfflineContext();
        return null;
      }
      if (online?.user?.id === offlineUserId && online?.profile?.id === offlineUserId && !online.error) {
        activeOfflineIdentity = null;
        return online;
      }
    } catch {}
  }
  return activeOfflineIdentity;
}

async function getCabinetIdentity() {
  let online = null;
  // navigator.onLine is the decisive fast path: do not import the remote
  // Supabase ESM graph when the device is already known to be disconnected.
  // Otherwise a slow CDN timeout can leave the cabinet on its loading screen.
  if (globalThis.navigator?.onLine === false) {
    try {
      const offline = await getCachedOfflineIdentity(new TypeError("offline"));
      if (offline?.user?.id && offline?.profile?.id === offline.user.id &&
          offline.supabaseAuthenticated === false && api.isOfflineVaultUnlocked()) {
        return { ...offline, offline: true, error: null };
      }
      return { user: null, profile: null, error: new Error("Нет сети и не найдено разблокированное локальное хранилище") };
    } catch (error) {
      return { user: null, profile: null, error };
    }
  }
  try {
    online = await getCurrentIdentity();
    if (!online?.error && online?.user?.id && online?.profile?.id === online.user.id) return online;
  } catch (error) {
    online = { user: null, profile: null, error };
  }
  // Offline identity is only available after a previously verified online login
  // unlocked this device-bound vault. It is not a substitute for server auth.
  try {
    const offline = await getCachedOfflineIdentity(online?.error);
    if (offline?.user?.id && offline?.profile?.id === offline.user.id &&
        offline.supabaseAuthenticated === false && api.isOfflineVaultUnlocked()) {
      return { ...offline, offline: true, error: null };
    }
  } catch {}
  return online || { user: null, profile: null, error: new Error("Не удалось проверить учётную запись") };
}

async function getChecklistIdentity() {
  if (globalThis.navigator?.onLine === false) return getCabinetIdentity();
  const active = await getOfflineIdentity();
  const identity=active?.user&&active?.profile?active:await getCabinetIdentity();
  await refreshFleetMileage(identity);
  return identity;
}

async function getLastOfflineUserId() {
  return offlineVault.database.getMeta("offline:last-user-id");
}

async function signOut() {
  const wasOfflineIdentity = Boolean(activeOfflineIdentity);
  offlineLogoutRequested = true;
  try { globalThis.localStorage?.removeItem(OFFLINE_OWNER_KEY); } catch {}
  try { await offlineVault.database.setMeta("offline:logout-requested", true); } catch {}
  try { globalThis.localStorage?.setItem("tmh-offline-logout-requested", "true"); } catch {}
  clearActiveOfflineContext();
  if (wasOfflineIdentity) {
    try {
      if (client) await client.auth.signOut({ scope: "local" });
      else globalThis.localStorage?.removeItem(STORAGE_KEY);
    } catch {
      try { globalThis.localStorage?.removeItem(STORAGE_KEY); } catch {}
    }
    return { error: null, offline: true };
  }
  try {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      try { await supabase.auth.signOut({ scope: "local" }); } catch {}
      try { globalThis.localStorage?.removeItem(STORAGE_KEY); } catch {}
    }
    return { error: error || null };
  } catch (error) {
    try { globalThis.localStorage?.removeItem(STORAGE_KEY); } catch {}
    return { error };
  }
}

const api = Object.freeze({
  get client() { return client; },
  getClient() { return getSupabaseClient(); },
  offlineVault,

  getOfflineIdentity,
  getFleetMileageMinimum(ownerId,series,number,baseline){return fleetMileage.minimum(ownerId,series,number,baseline);},
  getFleetMileageRows(ownerId){return ownerId?fleetMileage.list(ownerId):[];},
  async refreshFleetMileage(force=false){
    if(globalThis.navigator?.onLine===false)return false;
    try{return await refreshFleetMileage(await getCurrentIdentity(),force);}catch{return false;}
  },
  async getDeveloperMileageSnapshot(force=true){
    // Use the verified identity from the same auth bridge that actually queries Supabase,
    // not the storage UID of the native form (it can be unset in developer panels).
    const identity=await getCabinetIdentity();
    const uid=identity?.user?.id;
    if(identity?.error||!uid||identity?.profile?.id!==uid||identity.profile.role!=="developer")
      throw Error("Войдите под учётной записью разработчика для получения актуального пробега");
    const fresh=!identity.offline&&globalThis.navigator?.onLine!==false
      ? await refreshFleetMileage(identity,force) : false;
    return {userId:uid,fresh, ...fleetMileage.confirmedSnapshot(uid)};
  },
  async getFleetMileageHistory(series,number){
    const identity=await getCurrentIdentity();
    if(identity?.error||identity?.profile?.role!=="developer"||!identity?.user?.id)throw Error("История доступна только разработчику после онлайн-входа");
    const client=await getSupabaseClient();
    const res=await client.rpc("tmh_test_mileage_history",{p_series:String(series),p_number:String(number)});
    if(res.error)throw Error(res.error.message||"Не удалось загрузить историю");
    return res.data||[];
  },
  async correctFleetMileage(series,number,value,reason){
    const identity=await getCurrentIdentity();
    if(identity?.error||identity?.profile?.role!=="developer"||!identity?.user?.id)throw Error("Корректировка доступна только разработчику");
    const result=await fleetMileage.correct(identity.user.id,series,number,value,reason);
    await refreshFleetMileage(identity,true);return result;
  },
  getCabinetIdentity,
  getChecklistIdentity,
  activateDeviceVault,
  getCachedOfflineIdentity,
  saveOfflineChecklist,
  saveOfflineChecklistForActiveInstance,
  beginNewOfflineChecklistInstance,
  activateOfflineChecklistInstance,
  createOfflineChecklistInstance,
  openPlannedChecklist,
  saveOfflineChecklistInstance,
  loadOfflineChecklistInstance,
  listOfflineChecklistInstances,
  removeLocalChecklistInstance,
  cleanupLocalChecklistInstances,
  listLocalChecklistCleanupLog,
  migrateLegacyChecklist,
  enableOfflineCloudSync,
  isOfflineVaultUnlocked() { return Boolean(activeOfflineVault && activeOfflineUserId); },
  loadOfflineChecklist,
  hasOfflineChecklist,
  getLastOfflineUserId,
  checkServiceHealth(signal) {
    return fetch(SUPABASE_URL + "/auth/v1/health", {
      method: "GET", mode: "cors", cache: "no-store",
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY }, signal,
    });
  },
  async getSaveDelivery(receipt) {
    const owner = activeOfflineUserId, vault = activeOfflineVault;
    if (!vault || !owner || receipt.userId !== owner) return "unknown";
    if (!receipt.queued) return receipt.saved ? "local-only" : "unknown";
    if (!receipt.cloudId || !receipt.opId) return "unknown";
    const status = await offlineVault.database.getSaveDelivery(owner, receipt.cloudId, receipt.opId);
    return owner === activeOfflineUserId && vault === activeOfflineVault ? status : "unknown";
  },
  getOfflineSyncStatus() { return offlineSyncStatus; },
  syncOfflineNow() { return offlineSyncCoordinator ? offlineSyncCoordinator.syncNow() : Promise.resolve({ status: "locked" }); },
  storageKey: STORAGE_KEY,
  getCurrentIdentity,
  signIn,
  signOut,
  onAuthStateChange(callback) {
    return subscribeAuthState(callback);
  },
});

// Module scripts execute after parsing; consumers can await this promise before init().
window.TMHAuth = api;
window.TMHAuthReady = Promise.resolve(api);
