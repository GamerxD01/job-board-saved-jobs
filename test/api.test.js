import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

let dir;
let server;
let base;

async function start() {
  server = createApp({ savedFile: join(dir, "saved.json") }).listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
}

async function stop() {
  server.closeAllConnections();
  server.close();
  await once(server, "close");
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "saved-api-"));
  await start();
});

afterEach(async () => {
  await stop();
  await rm(dir, { recursive: true, force: true });
});

function post(body) {
  return fetch(`${base}/api/saved`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

const save = (jobId) => post(JSON.stringify({ jobId }));
const remove = (jobId) => fetch(`${base}/api/saved/${jobId}`, { method: "DELETE" });

async function savedIds() {
  const res = await fetch(`${base}/api/saved`);
  assert.equal(res.status, 200);
  return (await res.json()).map((job) => job.id);
}

async function assertError(res, status, message) {
  assert.equal(res.status, status);
  assert.match((await res.json()).error, message);
}

test("nothing is saved at first", async () => {
  assert.deepEqual(await savedIds(), []);
});

test("saving a job returns 201 and the full job", async () => {
  const res = await save("j2");
  assert.equal(res.status, 201);
  assert.equal((await res.json()).company, "Kite Learning");
  assert.deepEqual(await savedIds(), ["j2"]);
});

test("saving the same job twice returns 200 and keeps one copy", async () => {
  await save("j2");
  const res = await save("j2");
  assert.equal(res.status, 200);
  assert.equal((await res.json()).id, "j2");
  assert.deepEqual(await savedIds(), ["j2"]);
});

test("saved jobs are full jobs, in the order they were saved", async () => {
  await save("j6");
  await save("j1");
  const saved = await (await fetch(`${base}/api/saved`)).json();
  const jobs = await (await fetch(`${base}/api/jobs`)).json();
  assert.deepEqual(saved, [jobs.find((j) => j.id === "j6"), jobs.find((j) => j.id === "j1")]);
});

test("an unknown job id is a 404 and saves nothing", async () => {
  await assertError(await save("nope"), 404, /No job with id "nope"/);
  assert.deepEqual(await savedIds(), []);
});

for (const [name, body, message] of [
  ["a missing jobId", "{}", /jobId must be/],
  ["an empty jobId", '{ "jobId": "" }', /jobId must be/],
  ["a jobId that is not a string", '{ "jobId": 1 }', /jobId must be/],
  ["a null body", "null", /jobId must be/],
  ["an empty body", "", /not valid JSON/],
  ["broken JSON", '{ "jobId": ', /not valid JSON/],
  ["a body that is too big", JSON.stringify({ jobId: "x".repeat(10_000) }), /over 10000 bytes/],
]) {
  test(`${name} is a 400`, async () => {
    await assertError(await post(body), 400, message);
  });
}

test("removing a job returns 204, and 404 the second time", async () => {
  await save("j1");
  await save("j2");
  assert.equal((await remove("j1")).status, 204);
  assert.deepEqual(await savedIds(), ["j2"]);
  await assertError(await remove("j1"), 404, /not in the saved list/);
});

test("a badly encoded id in the URL is a 400", async () => {
  await assertError(await remove("%E0%A4%A"), 400, /not valid/);
});

test("other methods are a 405 that says what is allowed", async () => {
  const list = await fetch(`${base}/api/saved`, { method: "PUT" });
  assert.equal(list.headers.get("allow"), "GET, POST");
  await assertError(list, 405, /not allowed/);

  const item = await fetch(`${base}/api/saved/j1`);
  assert.equal(item.headers.get("allow"), "DELETE");
  await assertError(item, 405, /not allowed/);
});

test("saved jobs are still there after the server restarts", async () => {
  await save("j3");
  await save("j5");
  await stop();
  await start();
  assert.deepEqual(await savedIds(), ["j3", "j5"]);
});
