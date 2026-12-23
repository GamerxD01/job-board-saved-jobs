const list = document.getElementById("jobs");
const search = document.getElementById("search");
const savedList = document.getElementById("saved");
const savedHeading = document.getElementById("saved-heading");
const empty = document.getElementById("empty");
const error = document.getElementById("error");

let savedJobs = [];

/** Calls the API. Throws an Error with a message that can be shown to the user. */
async function api(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw new Error("Could not reach the server. Check that it is running and try again.");
  }
  const body = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

function showError(err) {
  error.textContent = err.message;
  error.hidden = false;
}

function clearError() {
  error.hidden = true;
}

function jobItem(job, button) {
  const title = document.createElement("strong");
  title.textContent = job.title;
  const details = document.createElement("span");
  details.textContent = `${job.company}, ${job.location}. Rs\u00a0${job.stipend.toLocaleString("en-IN")} a month.`;
  const text = document.createElement("div");
  text.append(title, details);

  const li = document.createElement("li");
  li.append(text, button);
  return li;
}

function saveButton(job) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.jobId = job.id;
  button.dataset.jobName = `${job.title} at ${job.company}`;
  button.addEventListener("click", () => save(job, button));
  return button;
}

function removeButton(job) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Remove";
  button.setAttribute("aria-label", `Remove ${job.title} at ${job.company}`);
  button.addEventListener("click", () => remove(job, button));
  return button;
}

/** Makes every Save button match the saved jobs. */
function updateSaveButtons() {
  const savedIds = new Set(savedJobs.map((job) => job.id));
  for (const button of list.querySelectorAll("button")) {
    const isSaved = savedIds.has(button.dataset.jobId);
    button.disabled = isSaved;
    button.textContent = isSaved ? "Saved" : "Save";
    button.setAttribute("aria-label", `${button.textContent} ${button.dataset.jobName}`);
  }
}

function setSaved(jobs) {
  savedJobs = jobs;
  savedHeading.textContent = jobs.length ? `Saved jobs (${jobs.length})` : "Saved jobs";
  empty.hidden = jobs.length > 0;
  savedList.replaceChildren(...jobs.map((job) => jobItem(job, removeButton(job))));
  updateSaveButtons();
}

async function showJobs() {
  const query = search.value;
  try {
    const jobs = await api(`/api/jobs?q=${encodeURIComponent(query)}`);
    if (query !== search.value) return; // A newer search has started.
    list.replaceChildren(...jobs.map((job) => jobItem(job, saveButton(job))));
    updateSaveButtons();
  } catch (err) {
    showError(err);
  }
}

async function showSaved() {
  try {
    setSaved(await api("/api/saved"));
  } catch (err) {
    showError(err);
  }
}

async function save(job, button) {
  clearError();
  button.disabled = true;
  try {
    const saved = await api("/api/saved", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: job.id }),
    });
    setSaved([...savedJobs.filter((j) => j.id !== saved.id), saved]);
  } catch (err) {
    button.disabled = false;
    showError(err);
  }
}

async function remove(job, button) {
  clearError();
  button.disabled = true;
  try {
    await api(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
    setSaved(savedJobs.filter((j) => j.id !== job.id));
    savedHeading.focus(); // The button that had focus is gone.
  } catch (err) {
    button.disabled = false;
    showError(err);
    await showSaved(); // It may have been removed in another tab.
  }
}

search.addEventListener("input", () => {
  clearError();
  showJobs();
});
showJobs();
showSaved();
