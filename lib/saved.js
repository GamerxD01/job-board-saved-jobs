// The saved jobs: pure list functions, and a small store that keeps the list in a JSON file.
// Only job ids are stored. The jobs themselves always come from jobs.json.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { findJob } from "./jobs.js";

/** Adds a job id to the end of the list, unless it is already there. */
export function addSaved(ids, jobId) {
  if (ids.includes(jobId)) return { ids, added: false };
  return { ids: [...ids, jobId], added: true };
}

export function removeSaved(ids, jobId) {
  if (!ids.includes(jobId)) return { ids, removed: false };
  return { ids: ids.filter((id) => id !== jobId), removed: true };
}

/** The full jobs for a list of ids, in the same order. Ids that no longer match a job are skipped. */
export function toJobs(ids, jobs) {
  return ids.map((id) => findJob(jobs, id)).filter((job) => job !== null);
}

export function createSavedStore(path) {
  // Every change reads the file, edits the list and writes it back. Running tasks
  // one at a time stops two requests from overwriting each other's change.
  let last = Promise.resolve();
  function inTurn(task) {
    const result = last.then(task);
    last = result.catch(() => {});
    return result;
  }

  return {
    list: () => inTurn(() => readIds(path)),

    add: (jobId) =>
      inTurn(async () => {
        const { ids, added } = addSaved(await readIds(path), jobId);
        if (added) await writeIds(path, ids);
        return added;
      }),

    remove: (jobId) =>
      inTurn(async () => {
        const { ids, removed } = removeSaved(await readIds(path), jobId);
        if (removed) await writeIds(path, ids);
        return removed;
      }),
  };
}

async function readIds(path) {
  let raw;
  try {
    raw = await readFile(path, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") return []; // Nothing has been saved yet.
    throw err;
  }

  const ids = parseIds(raw);
  if (ids) return ids;

  // Start again with an empty list, but keep the damaged file so it can be looked at.
  const backup = `${path}.corrupt`;
  await rename(path, backup);
  console.warn(`${path} is not a list of job ids. Moved it to ${backup} and started an empty list.`);
  return [];
}

function parseIds(raw) {
  try {
    const ids = JSON.parse(raw);
    return Array.isArray(ids) && ids.every((id) => typeof id === "string") ? ids : null;
  } catch {
    return null;
  }
}

/** Writes to a temporary file first, so a crash half way cannot damage the real one. */
async function writeIds(path, ids) {
  const temporary = `${path}.tmp`;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(temporary, `${JSON.stringify(ids, null, 2)}\n`);
  await rename(temporary, path);
}
