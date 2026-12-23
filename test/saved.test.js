import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addSaved, createSavedStore, removeSaved, toJobs } from "../lib/saved.js";

let dir;
let file;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "saved-jobs-"));
  file = join(dir, "saved.json");
});

afterEach(() => rm(dir, { recursive: true, force: true }));

test("addSaved puts a new id at the end and leaves the original list alone", () => {
  const ids = ["j2"];
  assert.deepEqual(addSaved(ids, "j1"), { ids: ["j2", "j1"], added: true });
  assert.deepEqual(ids, ["j2"]);
});

test("addSaved keeps one copy of an id", () => {
  assert.deepEqual(addSaved(["j1", "j2"], "j1"), { ids: ["j1", "j2"], added: false });
});

test("removeSaved takes out only the given id", () => {
  assert.deepEqual(removeSaved(["j1", "j2", "j3"], "j2"), { ids: ["j1", "j3"], removed: true });
});

test("removeSaved reports an id that is not in the list", () => {
  assert.deepEqual(removeSaved(["j1"], "j2"), { ids: ["j1"], removed: false });
});

test("toJobs keeps the saved order and skips jobs that no longer exist", () => {
  const jobs = [{ id: "j1" }, { id: "j2" }, { id: "j3" }];
  assert.deepEqual(toJobs(["j3", "gone", "j1"], jobs), [{ id: "j3" }, { id: "j1" }]);
});

test("the store is empty when there is no file yet", async () => {
  assert.deepEqual(await createSavedStore(file).list(), []);
});

test("a new store on the same file reads what the last one saved", async () => {
  const store = createSavedStore(file);
  await store.add("j2");
  await store.add("j1");
  await store.remove("j2");
  assert.deepEqual(await createSavedStore(file).list(), ["j1"]);
});

test("the store creates missing folders and leaves no temporary file", async () => {
  const nested = join(dir, "a", "b");
  await createSavedStore(join(nested, "saved.json")).add("j1");
  assert.deepEqual(await readdir(nested), ["saved.json"]);
});

test("changes made at the same time are all kept", async () => {
  const store = createSavedStore(file);
  const ids = Array.from({ length: 20 }, (_, i) => `j${i}`);
  await Promise.all(ids.map((id) => store.add(id)));
  assert.deepEqual(await store.list(), ids);
});

for (const [name, content] of [
  ["broken JSON", '["j1", '],
  ["JSON that is not a list of ids", '{ "j1": true }'],
]) {
  test(`${name} is set aside with a warning, and saving still works`, async (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    await writeFile(file, content);
    const store = createSavedStore(file);

    assert.deepEqual(await store.list(), []);
    assert.equal(warn.mock.callCount(), 1);
    assert.equal(await readFile(`${file}.corrupt`, "utf8"), content);

    await store.add("j1");
    assert.deepEqual(await store.list(), ["j1"]);
  });
}

test("a file that cannot be read is an error, not an empty list", async () => {
  // A folder where the file should be fails with something other than "not found".
  await assert.rejects(createSavedStore(dir).list());
});
