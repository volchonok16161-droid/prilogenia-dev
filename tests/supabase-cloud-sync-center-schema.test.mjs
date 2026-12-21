import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createCloudSync, CloudSyncError } from "../offline/supabase-cloud-sync.js";

const USER = "11111111-1111-4111-8111-111111111111";
const CENTER = "33333333-3333-4333-8333-333333333333";
const ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const payload = { schemaVersion: 1, mode: "complex", state: { general: { type: "3ЭС5К", number: "123" }, values: {} }, photoManifest: [] };

function mockClient(responses = []) {
  const calls = [];
  return {
    calls,
    from(table) {
      const call = { table, filters: [], action: null, values: null };
      calls.push(call);
      const builder = {
        select(columns) { call.columns = columns; return builder; },
        eq(column, value) { call.filters.push([column, value]); return builder; },
        order(column, options) { call.order = [column, options]; return builder; },
        insert(values) { call.action = "insert"; call.values = values; return builder; },
        update(values) { call.action = "update"; call.values = values; return builder; },
        delete() { call.action = "delete"; return builder; },
        single() { return Promise.resolve(responses.shift() ?? { data: null, error: null }); },
        maybeSingle() { return Promise.resolve(responses.shift() ?? { data: null, error: null }); },
        then(resolve, reject) { return Promise.resolve(responses.shift() ?? { data: [], error: null }).then(resolve, reject); },
      };
      return builder;
    },
  };
}
function fixture({ role = "employee", centerId = CENTER, responses = [], user = USER } = {}) {
  const client = mockClient(responses);
  const authApi = {
    client,
    async getCurrentIdentity() {
      return user ? { user: { id: user }, profile: { id: user, role, center_id: centerId }, error: null }
        : { user: null, profile: null, error: new Error("signed out") };
    },
  };
  return { cloud: createCloudSync(authApi), client };
}

test("list uses checklist_records and filters to the authenticated owner", async () => {
  const { cloud, client } = fixture({ responses: [{ data: [], error: null }] });
  assert.deepEqual(await cloud.list(), []);
  assert.equal(client.calls[0].table, "checklist_records");
  assert.deepEqual(client.calls[0].filters, [["owner_id", USER]]);
});

test("create derives owner and center from verified profile and stores the native mode", async () => {
  const row = { id: ID, owner_id: USER, center_id: CENTER, mode: "complex", revision: 1, payload };
  const { cloud, client } = fixture({ responses: [{ data: row, error: null }] });
  await cloud.create({ id: ID, ownerId: "22222222-2222-4222-8222-222222222222", title: "Тест", equipmentType: "complex", payload });
  assert.equal(client.calls[0].table, "checklist_records");
  assert.equal(client.calls[0].values.owner_id, USER);
  assert.equal(client.calls[0].values.center_id, CENTER);
  assert.equal(client.calls[0].values.mode, "complex");
  assert.equal(client.calls[0].values.revision, 1);
});

test("update uses compare-and-swap on id, owner, center and revision", async () => {
  const row = { id: ID, owner_id: USER, center_id: CENTER, mode: "complex", revision: 5, payload };
  const { cloud, client } = fixture({ responses: [{ data: row, error: null }] });
  await cloud.update({ id: ID, expectedRevision: 4, title: "Тест", equipmentType: "complex", payload });
  assert.deepEqual(client.calls[0].filters, [["id", ID], ["owner_id", USER], ["center_id", CENTER], ["revision", 4]]);
  assert.equal(client.calls[0].values.revision, 5);
  assert.equal(client.calls[0].values.mode, "complex");
});

test("stale revision is reported as a conflict", async () => {
  const { cloud } = fixture({ responses: [{ data: null, error: null }] });
  await assert.rejects(cloud.update({ id: ID, expectedRevision: 4, title: "Тест", equipmentType: "complex", payload }),
    (error) => error instanceof CloudSyncError && error.code === "REVISION_CONFLICT");
});

test("completion increments revision and sets completed status", async () => {
  const row = { id: ID, owner_id: USER, center_id: CENTER, mode: "complex", revision: 6, status: "completed", payload };
  const { cloud, client } = fixture({ responses: [{ data: row, error: null }] });
  await cloud.complete(ID, 5);
  assert.equal(client.calls[0].values.status, "completed");
  assert.equal(client.calls[0].values.revision, 6);
  assert.deepEqual(client.calls[0].filters, [["id", ID], ["owner_id", USER], ["center_id", CENTER], ["revision", 5]]);
});

test("admins cannot create employee cloud checklist records", async () => {
  const { cloud, client } = fixture({ role: "admin" });
  await assert.rejects(cloud.create({ id: ID, title: "Тест", equipmentType: "complex", payload }),
    (error) => error.code === "ROLE_NOT_ALLOWED");
  assert.equal(client.calls.length, 0);
});

test("inline photo data is rejected before database access", async () => {
  const { cloud, client } = fixture();
  await assert.rejects(cloud.create({ id: ID, title: "Тест", equipmentType: "complex", payload: { ...payload, photo: "data:image/png;base64,AAAA" } }),
    (error) => error.code === "INLINE_PHOTO_UNSUPPORTED");
  assert.equal(client.calls.length, 0);
});

test("migration installs a monotonic revision guard on checklist_records", async () => {
  const sql = await readFile(new URL("../supabase/migrations/20261221150000_checklist_records_revision_guard.sql", import.meta.url), "utf8");
  assert.match(sql, /new\.owner_id is distinct from old\.owner_id/);
  assert.match(sql, /new\.center_id is distinct from old\.center_id/);
  assert.match(sql, /new\.revision is distinct from old\.revision \+ 1/);
  assert.match(sql, /before insert or update on public\.checklist_records/i);
});
