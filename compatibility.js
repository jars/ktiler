const api = "https://api.github.com/repos/jars/ktiler/actions";
const runs = "https://github.com/jars/ktiler/actions/runs";
export const reuseLimit = 14;

// Scheduled runs can omit unchanged jobs. Follow the explicit reuse marker
// back to the actual tests, stopping at a full run or a different commit.
// A failure, cancellation or missing job must never resurrect an older pass.
export async function recentChecks(workflows, getJobs, branch, sha) {
  const candidates = workflows.filter((run) => run.head_branch === branch &&
    ["schedule", "workflow_dispatch", "push"].includes(run.event) && Number.isSafeInteger(run.id));
  const run = candidates[0];
  if (!run || (sha && run.head_sha !== sha)) return null;

  const jobs = new Map();
  for (const current of candidates) {
    if (current.head_sha !== run.head_sha) break;
    const results = await getJobs(current.id);
    for (const job of results) {
      if (!jobs.has(job.name)) jobs.set(job.name, { ...job, run_id: current.id });
    }
    const planner = results.find((job) => job.name === "Plan and build");
    if (current.conclusion === "cancelled" || planner?.conclusion !== "success" || !planner.steps?.some((step) =>
      step.name === "Reuse unchanged results" && step.conclusion === "success")) break;
  }
  return { run, jobs: [...jobs.values()] };
}

export async function latestChecks(request = fetch) {
  const signal = AbortSignal.timeout(15000);
  async function get(path) {
    const response = await request(api + path, { signal, credentials: "omit" });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    return response.json();
  }
  // Include failed runs. Never substitute a passing run or results from a PR.
  // The newest run can reuse a job from any of the preceding runs.
  const { workflow_runs } = await get(`/workflows/compatibility.yml/runs?branch=master&status=completed&per_page=${reuseLimit + 1}`);
  const report = await recentChecks(workflow_runs,
    async (id) => (await get(`/runs/${id}/jobs?per_page=100`)).jobs, "master");
  if (!report) throw new Error("No completed compatibility run");
  const { run, jobs } = report;
  return {
    url: `${runs}/${run.id}`,
    date: new Date(run.run_started_at),
    commit: run.head_sha.slice(0, 7),
    jobs,
  };
}

export function jobChecks(job) {
  const native = job?.steps?.find((step) => step.name.startsWith("Native KWin "));
  const versions = native?.name.match(/^Native KWin ([\d.]+) \/ Plasma ([\d.]+) \/ ktiler ([\d.]+)$/);
  const status = (check) => {
    if (check?.conclusion === "success") return "passed";
    if (["failure", "timed_out"].includes(check?.conclusion)) return "failed";
    return "unavailable";
  };
  return {
    versions: versions ? `KWin ${versions[1]} · Plasma ${versions[2]} · ktiler ${versions[3]}` : "",
    overall: status(job),
    kwin: status(native),
    terminal: status(job?.steps?.find((step) => step.name === "Terminal release")),
    direct: status(job?.steps?.find((step) => step.name === "Direct archive")),
  };
}

async function showChecks(panel) {
  const message = panel.querySelector('[role="status"]');
  const grid = panel.querySelector(".compatibility-jobs");
  const labels = panel.dataset;
  grid.setAttribute("aria-busy", "true");
  message.textContent = labels.loading;
  try {
    const run = await latestChecks();
    const date = run.date.toLocaleDateString(document.documentElement.lang, { dateStyle: "medium" });
    const link = panel.querySelector("[data-run]");
    link.href = run.url;
    message.textContent = `${date} · ${run.commit}`;
    for (const card of panel.querySelectorAll("[data-distribution]")) {
      const job = run.jobs.find(({ name }) => name === card.dataset.distribution);
      const checks = jobChecks(job);
      if (Number.isSafeInteger(job?.id)) card.querySelector("a").href = `${runs}/${job.run_id}/job/${job.id}`;
      if (!job) card.querySelector("dl").remove();
      const tested = job?.started_at && new Date(job.started_at).toLocaleDateString(document.documentElement.lang, { dateStyle: "medium" });
      card.querySelector("[data-versions]").textContent = [checks.versions, tested].filter(Boolean).join("\n");
      for (const result of card.querySelectorAll("[data-check]")) {
        result.dataset.result = checks[result.dataset.check];
        result.textContent = labels[result.dataset.result];
      }
    }
  } catch {
    // The static workflow links still work without API access.
    message.textContent = labels.unavailable;
    grid.removeAttribute("aria-busy");
    return;
  }
  grid.setAttribute("aria-busy", "false");
}

if (typeof document !== "undefined") {
  const panel = document.querySelector("#compatibility-checks");
  if (panel) showChecks(panel);
}
