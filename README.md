# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

---

# Saved jobs

Save the jobs you like, see them next to the list, and remove them when you are done.
They are still there after a reload or a server restart.

![The job board with two jobs saved. Their buttons read "Saved", and both are in the Saved jobs list with Remove buttons.](docs/saved-jobs.png)

## What I built

- A **Save** button on every job. It reads **Saved** once the job is in your list, in search results too.
- A **Saved jobs** list on the same page, with a **Remove** button on each job.
- A message on the page whenever a request fails, so nothing fails silently.
- Three API routes. Every error is JSON, in the starter's shape: `{ "error": "..." }`.

| Request | Success | Errors |
| --- | --- | --- |
| `GET /api/saved` | `200` and the saved jobs, in the order they were saved | |
| `POST /api/saved` with `{ "jobId": "j2" }` | `201` and the job, or `200` if it was already saved | `400` bad body, `404` unknown job |
| `DELETE /api/saved/:jobId` | `204` | `400` badly encoded id, `404` not in the list |

Any other method on these routes gets a `405`.

| File | What changed |
| --- | --- |
| `lib/saved.js` | New. The list functions, and the store that reads and writes the file. |
| `server.js` | The three routes. `createApp` can take a file path, so tests never touch real data. |
| `public/` | The Save buttons, the saved list and the error message. |
| `test/saved.test.js`, `test/api.test.js` | New. 28 tests on top of the starter's 3. |

## How to run it and the tests

You need Node 20 or newer. There is still nothing to install.

```
npm start      # then open http://localhost:3000
npm test       # 31 tests
```

Saved jobs are kept in `data/saved.json`, which is created on the first save. To start again,
stop the server and delete that file. To keep it somewhere else, set `SAVED_FILE`.

The tests run the real server on a free port with a temporary file. Besides the normal flow, they
cover a repeat save, bad input, a restart, a damaged file and 20 saves at the same moment.

## One decision and why

**The file holds only job ids, and changes to it run one at a time.**

Copying whole jobs into the file would make reading simpler, but a copy goes out of date as soon
as the job changes. With ids, `jobs.json` stays the only source, and a job that is taken down
simply drops out of the list.

A JSON file has a catch: each change reads the whole file, edits it and writes it back. Two saves
at the same moment could both read the old list, and one would be lost. So the store puts its
work in a queue. It also writes to a temporary file and renames it, so a crash half way cannot
leave a broken file.

The trade-off is that the queue lives inside one server process. That fits this app. Two servers
sharing the file would need a database.

## What I would do next

1. **A list per student.** There are no accounts yet, so everyone using a server shares one list.
2. **SQLite instead of the file**, once there are accounts or more than one server process.
3. **Browser tests in the project.** The page was checked in a real browser, but by a script that is
   not included, because it would have added the first package.

## Use of AI tools

I worked with Claude, an AI assistant. I gave it a phase-by-phase plan that set the main choices: no
packages, job ids instead of copies, safe file writes, the status codes and the cases to test.
Claude wrote the code, the tests and this section of the README from that plan.
