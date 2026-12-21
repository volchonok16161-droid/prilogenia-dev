// Owner-scoped offline checklist instances. Each explicitly created form gets
// its own local record id and cloud entity id; autosaves only update that instance.
import { buildOfflineCloudEnvelope, OFFLINE_CHECKLIST_MODES, isSupportedChecklistMode } from "./offline-checklist-schema.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PREFIX = "checklist-instance:";

function assertUserId(value) {
  if (typeof value !== "string" || !UUID_RE.test(value)) throw new TypeError("A valid account UUID is required");
  return value.toLowerCase();
}
function assertMode(mode) {
  if (!isSupportedChecklistMode(mode)) {
    const error = new TypeError("Unsupported checklist mode");
    error.code = "UNSUPPORTED_CHECKLIST_MODE";
    throw error;
  }
  return mode;
}
function assertState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state) ||
      !state.general || typeof state.general !== "object" ||
      !state.values || typeof state.values !== "object") {
    throw new TypeError("Checklist state must contain general and values objects");
  }
  return state;
}

export function createOfflineChecklistInstances({
  database, vault, store, userId,
  idFactory = () => globalThis.crypto.randomUUID(),
  cloudIdFactory = () => globalThis.crypto.randomUUID(),
  now = () => new Date().toISOString(),
} = {}) {
  const uid = assertUserId(userId);
  if (!database?.putRecord || !database?.getRecord || !database?.listRecords ||
      !database?.getMeta || !database?.putMetaIfAbsent || !database?.getCloudState ||
      typeof vault?.encrypt !== "function" || typeof vault?.decrypt !== "function" ||
      typeof store?.saveChecklist !== "function") {
    throw new TypeError("Offline checklist instance dependencies are incomplete");
  }

  function storageId(instanceId) {
    if (typeof instanceId !== "string" || !UUID_RE.test(instanceId)) throw new TypeError("A valid checklist instance UUID is required");
    return PREFIX + instanceId.toLowerCase();
  }

  async function decode(row, pendingOperations = null, unresolvedConflicts = null) {
    if (!row || row.userId !== uid || row.kind !== "checklist-snapshot") return null;
    const value = await vault.decrypt(row.encrypted);
    const instance = value?.instance;
    const state = value?.cloud?.payload?.state || value?.state;
    if (!instance || !UUID_RE.test(instance.instanceId || "") ||
        !isSupportedChecklistMode(instance.mode) ||
        !state || typeof state !== "object") return null;
    const cloudId = value?.cloud?.id || null;
    const cloudState = cloudId ? await database.getCloudState(uid, cloudId) : null;
    // list() supplies one queue snapshot for the whole collection. Avoid
    // opening a separate IndexedDB transaction for every checklist instance.
    const [operations, conflicts] = await Promise.all([
      pendingOperations === null ? database.listPending(uid) : pendingOperations,
      unresolvedConflicts === null
        ? (typeof database.listConflicts === "function" ? database.listConflicts(uid) : [])
        : unresolvedConflicts,
    ]);
    const pending = cloudId ? operations.some((operation) => operation.entityId === cloudId) : false;
    const conflict = cloudId ? conflicts.some((item) => item.entityId === cloudId && item.status === "unresolved") : false;
    return {
      instanceId: instance.instanceId,
      cloudId,
      mode: instance.mode,
      title: instance.title || OFFLINE_CHECKLIST_MODES[instance.mode],
      createdAt: instance.createdAt,
      updatedAt: instance.updatedAt || row.updatedAt,
      state,
      sync: conflict ? "conflict" : pending ? "pending-sync" : cloudState?.revision ? "synced" : "local-only",
      mileageConflict:!!cloudId&&operations.some(op=>op.entityId===cloudId&&op.lastError==="MILEAGE_BELOW_MINIMUM"),
      revision: cloudState?.revision || null,
      lastSyncedAt: cloudState?.syncedAt || null,
    };
  }

  async function persist(instanceId, mode, state, { create = false, localOnly = false, reservedCloudId = null, restoreExistingCloud = false } = {}) {
    const key = storageId(instanceId);
    const normalizedMode = assertMode(mode);
    assertState(state);
    const previousRow = await database.getRecord(key, uid);
    if (!create && !previousRow) throw new Error("Checklist instance does not exist on this device");
    if (create && previousRow) throw new Error("Checklist instance already exists");
    const previous = previousRow ? await decode(previousRow) : null;
    if (previous && previous.mode !== normalizedMode) throw new Error("Checklist mode cannot be changed for an existing instance");
    const planned=state.__tmhPlanAssignment, previousPlan=previous?.state?.__tmhPlanAssignment;
    if(planned && (planned.checklistId!==instanceId || (create && reservedCloudId!==instanceId)))
      throw new Error("Назначенный чек-лист нельзя сохранить как другое задание");
    if(previous && (planned||previousPlan) && (!planned||!previousPlan||planned.id!==previousPlan.id||planned.checklistId!==previousPlan.checklistId))
      throw new Error("Нельзя перезаписать назначенный чек-лист другим осмотром");

    const stamp = now();
    const createdAt = previous?.createdAt || stamp;
    const mappingKey = "offline:cloud-id:" + uid + ":instance:" + instanceId;
    let cloudId = await database.getMeta(mappingKey);
    if (!cloudId) {
      const candidate = reservedCloudId || cloudIdFactory();
      if (typeof candidate !== "string" || !UUID_RE.test(candidate)) throw new TypeError("Cloud checklist id factory must return a UUID");
      // Another tab may have allocated an id after getMeta. Preserve the
      // first durable mapping instead of overwriting it with a second cloud id.
      cloudId = await database.putMetaIfAbsent(mappingKey, candidate);
    }
    if (typeof cloudId !== "string" || !UUID_RE.test(cloudId)) {
      throw new Error("Stored cloud checklist identity is invalid");
    }
    if(reservedCloudId && cloudId!==reservedCloudId)throw new Error("Идентификатор задания не совпадает с локальным черновиком");
    const cloudState = await database.getCloudState(uid, cloudId);
    if(reservedCloudId && cloudState?.revision && !restoreExistingCloud)throw new Error("Облачная копия уже существует; создание отменено");
    const envelope = buildOfflineCloudEnvelope({
      mode: normalizedMode,
      state,
      cloudId,
      ...(cloudState?.revision ? { expectedRevision: cloudState.revision } : {}),
    });
    const instance = {
      instanceId, mode: normalizedMode, createdAt, updatedAt: stamp,
      title: envelope.cloud.title,
    };
    const localValue = { ...envelope, instance };
    const encrypted = await vault.encrypt(localValue);
    const verified = await vault.decrypt(encrypted);
    if (JSON.stringify(verified) !== JSON.stringify(localValue)) {
      throw new Error("Encrypted checklist instance failed verification");
    }
    // Persist locally first. If queue creation fails, this encrypted version remains usable.
    await database.putRecord({
      id: key, userId: uid, kind: "checklist-snapshot", encrypted, updatedAt: stamp,
    });

    const cloudEnabled = await database.getMeta("offline:cloud-sync-enabled:" + uid);
    if (localOnly || cloudEnabled !== true) {
      return { saved: true, encrypted: true, queued: false, status: "local-only", cloudId, ...instance };
    }
    try {
      const queued = await store.saveChecklist({
        id: key,
        value: localValue,
        operation: cloudState?.revision ? "update" : "create",
        entityId: cloudId,
        kind: "checklist-snapshot",
      });
      return { saved: true, encrypted: true, queued: true, status: "pending-sync", cloudId, ...instance, ...queued };
    } catch (error) {
      return {
        saved: true, encrypted: true, queued: false, status: "local-only",
        syncDeferred: true, syncError: error?.message || "Could not enqueue cloud sync",
        cloudId, ...instance,
      };
    }
  }

  // Serialize writes per checklist instance. Autosaves can overlap while
  // encryption/IndexedDB work is pending; without this queue an older snapshot
  // may finish last and overwrite a newer edit.
  const saveChains = new Map();
  async function save(instanceId, mode, state, options = {}) {
    const key = storageId(instanceId);
    const previous = saveChains.get(key) || Promise.resolve();
    const current = previous.catch(() => {}).then(() => persist(instanceId, mode, state, options));
    saveChains.set(key, current);
    try {
      return await current;
    } finally {
      if (saveChains.get(key) === current) saveChains.delete(key);
    }
  }

  async function create(mode, state) {
    const instanceId = idFactory();
    if (typeof instanceId !== "string" || !UUID_RE.test(instanceId)) throw new TypeError("Checklist instance id factory must return a UUID");
    const result = await save(instanceId, mode, state, { create: true });
    return { instanceId, ...result };
  }

  // Assignment reservation has its own durable instance and cloud UUID.
  async function createReserved(id,mode,state){
    return save(id,mode,state,{create:true,reservedCloudId:id});
  }

  // Import an existing cloud checklist as an encrypted, local-only instance.
  // It must never enqueue an upload: the cloud record remains the source of truth.
  async function createRestored(id,mode,state){
    return save(id,mode,state,{create:true,reservedCloudId:id,localOnly:true,restoreExistingCloud:true});
  }

  async function load(instanceId) {
    const row = await database.getRecord(storageId(instanceId), uid);
    return decode(row);
  }

  async function list() {
    const [rows, pendingOperations, unresolvedConflicts] = await Promise.all([
      database.listRecords(uid, "checklist-snapshot"),
      database.listPending(uid),
      typeof database.listConflicts === "function" ? database.listConflicts(uid) : [],
    ]);
    const result = [];
    for (const row of rows) {
      if (!row.id.startsWith(PREFIX)) continue;
      const item = await decode(row, pendingOperations, unresolvedConflicts);
      if (item) result.push(item);
    }
    return result.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  return Object.freeze({ create, createReserved, createRestored, save, load, list });
}
