<div align="center">

# Job board: saved jobs

**Save the jobs you like. Come back to them later.**

[![Node 20+](https://img.shields.io/badge/node-20%2B-3c873a)](package.json)
[![Dependencies: 0](https://img.shields.io/badge/dependencies-0-1a5fb4)](package.json)
[![Tests: 31](https://img.shields.io/badge/tests-31-1d6b3a)](test)

[What I built](#what-i-built) · [Run it](#how-to-run-it-and-the-tests) · [API](#the-api) · [How it works](#how-it-works) · [One decision](#one-decision-and-why) · [Next](#what-i-would-do-next)

<img src="docs/demo.gif" alt="Two jobs are saved, a search still shows which jobs are saved, the page is reloaded and the saved jobs are still there, then one is removed." width="800">

</div>

## What I built

- **Save** button on every job. It turns into **Saved**, in search results too.
- **Saved jobs** list on the same page, with a **Remove** button on each job.
- Saved jobs survive a page reload **and** a server restart.
- Saving twice keeps one copy. An unknown job gets a clear error, not a crash.
- If a request fails, the page says so, and you can try again.
- Every button names its job for screen readers, and the page fits a phone screen.

## How to run it and the tests

You need Node 20 or newer. There is nothing to install.

```bash
npm start      # then open http://localhost:3000
npm test       # 31 tests
```

Saved jobs are kept in `data/saved.json`, created on the first save. To start again, stop the server
and delete that file.

| Setting | Default | What it does |
| --- | --- | --- |
| `PORT` | `3000` | The port the server listens on |
| `SAVED_FILE` | `data/saved.json` | Where saved jobs are kept |

## The API

| Request | Success | Errors |
| --- | --- | --- |
| `GET /api/saved` | `200` the saved jobs, in the order they were saved | |
| `POST /api/saved` | `201` the job, or `200` if it was already saved | `400` bad body · `404` unknown job |
| `DELETE /api/saved/:jobId` | `204` | `400` badly encoded id · `404` not in the list |

Any other method on these routes gets a `405`. Every error has the starter's shape, `{ "error": "..." }`.

<details>
<summary><b>Try it with curl</b></summary>

```console
$ curl -X POST localhost:3000/api/saved -d '{ "jobId": "j2" }'
{"id":"j2","title":"Frontend Developer Intern","company":"Kite Learning","location":"Pune","stipend":15000}

$ curl -X POST localhost:3000/api/saved -d '{ "jobId": "nope" }'
{"error":"No job with id \"nope\""}

$ curl -X DELETE localhost:3000/api/saved/j2 -w '%{http_code}\n'
204
```

These are for a Unix shell or Git Bash. Windows PowerShell handles the quotes differently.

</details>

## How it works

```mermaid
flowchart LR
  page["Page<br/>public/app.js"] -- "GET, POST, DELETE<br/>/api/saved" --> server["Routes and checks<br/>server.js"]
  server -- "does this job exist?" --> jobs[("jobs.json")]
  server -- "add, remove, list" --> queue["Store: one change at a time<br/>lib/saved.js"]
  queue -- "write a temporary file,<br/>then rename it" --> file[("data/saved.json<br/>job ids only")]
```

| File | What changed |
| --- | --- |
| [`lib/saved.js`](lib/saved.js) | New. Pure list functions, and the store that reads and writes the file. |
| [`server.js`](server.js) | The three routes. `createApp` can take a file path, so tests never touch real data. |
| [`public/`](public) | The Save buttons, the saved list and the error message. |
| [`test/`](test) | 28 new tests on top of the starter's 3. |

The tests run the real server on a free port with a temporary file. Besides the normal flow, they cover:

| Case | What must happen |
| --- | --- |
| 20 saves at the same moment | All 20 are kept |
| The server restarts | The list is still there, in order |
| The saved file is damaged | It is moved aside with a warning, and saving still works |
| Broken JSON, a wrong type, a body that is too big | `400` with a clear message |
| A saved job is no longer in `jobs.json` | It drops out of the list |

## One decision and why

> **The file holds only job ids, and changes to it run one at a time.**

**Why ids?** Copying whole jobs would make reading simpler, but a copy goes out of date as soon as the
job changes. With ids, `jobs.json` stays the only source.

**Why one at a time?** Each change reads the whole file, edits it and writes it back. Two saves at the
same moment could both read the old list, and one would be lost. A small queue prevents that. Writing
to a temporary file and renaming it means a crash half way cannot leave a broken list.

**The trade-off:** the queue lives inside one server process. That fits this app. Two servers sharing
the file would need a database.

## What I would do next

1. **A list per student.** There are no accounts yet, so everyone using a server shares one list.
2. **SQLite instead of the file**, once there are accounts or more than one server process.
3. **Browser tests in the project.** I left them out because they would add the first package.

## Use of AI tools

I worked with Claude, an AI assistant. I gave it a phase-by-phase plan that set the main choices: no
packages, job ids instead of copies, safe file writes, the status codes and the cases to test.
Claude wrote the code, the tests and this README from that plan.

---

<details>
<summary><b>The starter app's own README</b></summary>

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

### Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

### What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

### Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

</details>
