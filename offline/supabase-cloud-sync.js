// Supabase checklist data layer adapted to the GC-scoped project schema.
// Every write derives owner_id and center_id from a freshly verified TMHAuth identity.
const TABLE = "checklist_records";
const COLUMNS = "id,owner_id,center_id,mode,title,series,loco_number,status,percent,payload,photo_paths,revision,started_at,completed_at,created_at,updated_at";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_PAYLOAD_BYTES = 512 * 1024;
const INLINE_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,/i;

export class CloudSyncError extends Error {
  constructor(code, message, cause) {
    super(message); this.name = "CloudSyncError"; this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}
function fail(code, message, cause) { throw new CloudSyncError(code, message, cause); }
function validateUuid(value, field = "id") {
  if (typeof value !== "string" || !UUID_RE.test(value)) fail("INVALID_INPUT", "Некорректный UUID: " + field);
  return value.toLowerCase();
}
function validateText(value, field, max, fallback = "") {
  const text = value == null ? fallback : String(value).trim();
  if (text.length > max) fail("INVALID_INPUT", "Поле " + field + " превышает " + max + " символов");
  return text;
}
function inspectPayload(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("INVALID_INPUT", "payload должен быть JSON-объектом");
  let json;
  try { json = JSON.stringify(value); } catch (error) { fail("INVALID_INPUT", "payload не удалось сериализовать", error); }
  if (typeof json !== "string") fail("INVALID_INPUT", "payload не является JSON-объектом");
  if (new TextEncoder().encode(json).byteLength > MAX_PAYLOAD_BYTES) fail("PAYLOAD_TOO_LARGE", "Размер данных чек-листа превышает 512 КБ");
  const scan = (item) => typeof item === "string" ? INLINE_IMAGE_RE.test(item) :
    Array.isArray(item) ? item.some(scan) :
    item && typeof item === "object" ? Object.values(item).some(scan) : false;
  if (scan(value)) fail("INLINE_PHOTO_UNSUPPORTED", "Фотографии должны храниться отдельно в приватном Supabase Storage");
  return value;
}
function unwrap(result, operation) {
  if (result?.error) {
    const mileage = /TMH_MILEAGE_BELOW_MINIMUM:(\d+)/.exec(String(result.error.message || ""));
    if (mileage) fail("MILEAGE_BELOW_MINIMUM", "Пробег не может быть меньше " + Number(mileage[1]).toLocaleString("ru-RU") + " км.", result.error);
    fail("CLOUD_REQUEST_FAILED", "Ошибка Supabase при операции: " + operation, result.error);
  }
  return result?.data;
}
function progressPercent(payload) {
  const values = payload?.state?.values || {};
  let total = 0, answered = 0;
  for (const row of Object.values(values)) {
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    for (const [key, value] of Object.entries(row)) {
      if (/_photo$/i.test(key)) continue;
      total++;
      if (value !== null && value !== undefined && String(value).trim() !== "") answered++;
    }
  }
  return total ? Math.max(0, Math.min(100, Math.round(answered * 100 / total))) : 0;
}
function normalize(row) {
  if (!row) return null;
  const manifest = Array.isArray(row.payload?.photoManifest) ? row.payload.photoManifest :
    (Array.isArray(row.photo_paths) ? row.photo_paths : []);
  return {
    ...row,
    equipment_type: row.mode,
    photoManifest: manifest,
  };
}

export function createCloudSync(authApi) {
  if (!authApi?.client?.from || typeof authApi.getCurrentIdentity !== "function") {
    fail("INVALID_CLIENT", "Не передан действующий клиент TMHAuth");
  }
  async function identity() {
    const value = await authApi.getCurrentIdentity();
    if (value?.error || !value?.user?.id || value?.profile?.id !== value.user.id) {
      fail("AUTH_REQUIRED", "Для облачной синхронизации необходима подтверждённая сессия");
    }
    const ownerId = validateUuid(value.user.id, "Supabase user.id");
    const profile = value.profile;
    if (!["employee", "assistant"].includes(profile.role) || !profile.center_id) {
      fail("ROLE_NOT_ALLOWED", "Создание и синхронизация чек-листов доступны сотрудникам назначенного ГЦ");
    }
    return { ownerId, centerId: validateUuid(profile.center_id, "center_id") };
  }
  async function list() {
    const { ownerId } = await identity();
    const result = await authApi.client.from(TABLE).select(COLUMNS)
      .eq("owner_id", ownerId).order("updated_at", { ascending: false });
    return (unwrap(result, "list") || []).map(normalize);
  }
  async function get(id) {
    const { ownerId } = await identity();
    validateUuid(id);
    const result = await authApi.client.from(TABLE).select(COLUMNS)
      .eq("id", id).eq("owner_id", ownerId).maybeSingle();
    const row = unwrap(result, "get");
    if (!row) fail("NOT_FOUND", "Чек-лист не найден или недоступен");
    return normalize(row);
  }
  async function create(input = {}) {
    const { ownerId, centerId } = await identity();
    const id = validateUuid(input.id, "id");
    const payload = inspectPayload(input.payload ?? {});
    const state = payload.state;
    const general = state?.general || {};
    const mode = validateText(input.equipmentType, "mode", 100);
    if (!mode) fail("INVALID_INPUT", "Не указан режим чек-листа");
    if (!String(general.type || "").trim() || !String(general.number || "").trim()) {
      fail("CHECKLIST_NOT_STARTED", "Укажите серию и номер локомотива перед созданием облачного чек-листа");
    }
    const manifest = Array.isArray(payload.photoManifest) ? payload.photoManifest : [];
    const row = {
      id, owner_id: ownerId, center_id: centerId, mode,
      title: validateText(input.title, "title", 200, "Новый чек-лист"),
      series: String(general.type).trim(), loco_number: String(general.number).trim(),
      status: "draft", percent: progressPercent(payload),
      payload, photo_paths: manifest, revision: 1,
    };
    const result = await authApi.client.from(TABLE).insert(row).select(COLUMNS).single();
    return normalize(unwrap(result, "create"));
  }
  async function update(input = {}) {
    const { ownerId, centerId } = await identity();
    const id = validateUuid(input.id);
    const revision = Number(input.expectedRevision);
    if (!Number.isSafeInteger(revision) || revision < 1) fail("INVALID_INPUT", "Для обновления требуется положительная expectedRevision");
    const payload = inspectPayload(input.payload ?? {});
    const general = payload.state?.general || {};
    const manifest = Array.isArray(payload.photoManifest) ? payload.photoManifest : [];
    const changes = {
      title: validateText(input.title, "title", 200, "Новый чек-лист"),
      mode: validateText(input.equipmentType, "mode", 100),
      series: String(general.type || "").trim() || null,
      loco_number: String(general.number || "").trim() || null,
      status: "draft", percent: progressPercent(payload), payload,
      photo_paths: manifest, revision: revision + 1,
    };
    const result = await authApi.client.from(TABLE).update(changes)
      .eq("id", id).eq("owner_id", ownerId).eq("center_id", centerId).eq("revision", revision)
      .select(COLUMNS).maybeSingle();
    const row = unwrap(result, "update");
    if (!row) fail("REVISION_CONFLICT", "Чек-лист изменён или удалён в другой сессии. Сначала загрузите актуальную версию.");
    return normalize(row);
  }
  async function complete(id, expectedRevision) {
    const { ownerId, centerId } = await identity();
    validateUuid(id);
    const revision = Number(expectedRevision);
    if (!Number.isSafeInteger(revision) || revision < 1) fail("INVALID_INPUT", "Для завершения требуется подтверждённая ревизия");
    const stamp = new Date().toISOString();
    const result = await authApi.client.from(TABLE).update({
      status: "completed", completed_at: stamp, revision: revision + 1,
    }).eq("id", id).eq("owner_id", ownerId).eq("center_id", centerId).eq("revision", revision)
      .select(COLUMNS).maybeSingle();
    const row = unwrap(result, "complete");
    if (!row) fail("REVISION_CONFLICT", "Чек-лист изменён в другой сессии. Обновите запись перед завершением.");
    return normalize(row);
  }
  async function remove(id) {
    const { ownerId } = await identity();
    validateUuid(id);
    const result = await authApi.client.from(TABLE).delete()
      .eq("id", id).eq("owner_id", ownerId).select("id").maybeSingle();
    if (!unwrap(result, "delete")) fail("NOT_FOUND", "Чек-лист не найден или недоступен");
    return true;
  }
  return Object.freeze({ list, get, create, update, complete, remove });
}
