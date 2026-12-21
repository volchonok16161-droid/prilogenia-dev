import test from "node:test";
import assert from "node:assert/strict";
import { createChecklistPhotoSync } from "../offline/supabase-cloud-photos.js";

const USER = "11111111-1111-4111-8111-111111111111";
const CENTER = "33333333-3333-4333-8333-333333333333";
const ROW = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const FILE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function fixture(centerId = CENTER) {
  const calls = [];
  const storageApi = {
    from(bucket) {
      assert.equal(bucket, "checklist-photos");
      return {
        async upload(path, blob, options) { calls.push({ kind: "upload", path, blob, options }); return { data: { path }, error: null }; },
        async remove(paths) { calls.push({ kind: "remove", paths }); return { data: paths, error: null }; },
        async download(path) { calls.push({ kind: "download", path }); return { data: new Blob([new Uint8Array([65])], { type: "image/png" }), error: null }; },
      };
    },
  };
  const authApi = {
    client: { storage: storageApi },
    async getCurrentIdentity() {
      return { user: { id: USER }, profile: { id: USER, role: "employee", center_id: centerId } };
    },
  };
  return { sync: createChecklistPhotoSync({ authApi, storageApi, idFactory: () => FILE }), calls };
}

test("photo uploads use the current center as the first Storage path segment", async () => {
  const { sync, calls } = fixture();
  const result = await sync.uploadState({
    checklistId: ROW, revision: 3,
    state: { values: { item1: { inspection_photo: "data:image/png;base64,QQ==" } } },
  });
  assert.equal(result.uploaded, 1);
  assert.equal(calls[0].path, CENTER + "/" + ROW + "/3/" + FILE);
  assert.equal(calls[0].options.upsert, false);
  assert.equal(result.manifest[0].itemId, "item1");
  assert.equal(result.manifest[0].field, "inspection_photo");
});

test("photo cleanup refuses paths belonging to another center", async () => {
  const { sync, calls } = fixture();
  const otherCenter = "44444444-4444-4444-8444-444444444444";
  await assert.rejects(sync.removeManifest([{
    itemId: "item1", field: "inspection_photo",
    path: otherCenter + "/" + ROW + "/3/" + FILE,
  }]), (error) => error.code === "INVALID_MANIFEST");
  assert.equal(calls.length, 0);
});

test("photo download validates center-scoped manifest and restores image data", async () => {
  const { sync, calls } = fixture();
  const state = { values: { item1: {} } };
  const result = await sync.restoreState({
    checklistId: ROW, state,
    manifest: [{ itemId: "item1", field: "inspection_photo", contentType: "image/png", path: CENTER + "/" + ROW + "/3/" + FILE }],
  });
  assert.equal(result.restored, 1);
  assert.match(result.state.values.item1.inspection_photo, /^data:image\/png;base64,/);
  assert.equal(calls[0].path, CENTER + "/" + ROW + "/3/" + FILE);
});
