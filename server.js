// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore, toJobs } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
const SAVED_FILE = process.env.SAVED_FILE ?? fileURLToPath(new URL("./data/saved.json", import.meta.url));
const MAX_BODY_BYTES = 10_000;

/** An error the client can fix. Its message is safe to send back. */
class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function sendMethodNotAllowed(res, allowed) {
  res.setHeader("allow", allowed);
  sendJson(res, 405, { error: `Method not allowed. Use ${allowed}.` });
}

async function readJson(req) {
  // Read to the end even when the body is too big, so the client still gets our answer.
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) throw new RequestError(400, `The body is over ${MAX_BODY_BYTES} bytes`);
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RequestError(400, "The body is not valid JSON");
  }
}

function decodeJobId(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    throw new RequestError(400, "The job id in the URL is not valid");
  }
}

async function listSaved(res, saved) {
  const [ids, jobs] = await Promise.all([saved.list(), loadJobs()]);
  sendJson(res, 200, toJobs(ids, jobs));
}

async function saveJob(req, res, saved) {
  const body = await readJson(req);
  const jobId = body?.jobId;
  if (typeof jobId !== "string" || !jobId) throw new RequestError(400, "jobId must be a non-empty string");

  const job = findJob(await loadJobs(), jobId);
  if (!job) throw new RequestError(404, `No job with id "${jobId}"`);

  const added = await saved.add(jobId);
  sendJson(res, added ? 201 : 200, job);
}

async function removeJob(res, saved, jobId) {
  const removed = await saved.remove(jobId);
  if (!removed) throw new RequestError(404, `Job "${jobId}" is not in the saved list`);
  res.writeHead(204);
  res.end();
}

export function createApp({ savedFile = SAVED_FILE } = {}) {
  const saved = createSavedStore(savedFile);

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      if (url.pathname === "/api/saved") {
        if (req.method === "GET") return await listSaved(res, saved);
        if (req.method === "POST") return await saveJob(req, res, saved);
        return sendMethodNotAllowed(res, "GET, POST");
      }
      if (url.pathname.startsWith("/api/saved/")) {
        if (req.method !== "DELETE") return sendMethodNotAllowed(res, "DELETE");
        return await removeJob(res, saved, decodeJobId(url.pathname.slice("/api/saved/".length)));
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      if (err instanceof RequestError) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
