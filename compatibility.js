const api = "https://api.github.com/repos/jars/ktiler/actions";
const runs = "https://github.com/jars/ktiler/actions/runs";

export async function latestChecks(request = fetch) {
  const signal = AbortSignal.timeout(10000);
  async function get(path) {
    const response = await request(api + path, { signal, credentials: "omit" });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    return response.json();
  }
  // Include failed runs. Never substitute a passing run or results from a PR.
  const { workflow_runs } = await get("/workflows/compatibility.yml/runs?branch=master&status=completed&per_page=10");
  const run = workflow_runs.find(({ event, head_branch }) =>
    head_branch === "master" && ["push", "schedule", "workflow_dispatch"].includes(event));
  if (!Number.isSafeInteger(run?.id)) throw new Error("No completed compatibility run");
  const { jobs } = await get(`/runs/${run.id}/jobs?per_page=100`);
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
  const labels = panel.dataset;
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
      if (Number.isSafeInteger(job?.id)) card.querySelector("a").href = `${run.url}/job/${job.id}`;
      if (!job) card.querySelector("dl").remove();
      card.querySelector("[data-versions]").textContent = checks.versions;
      for (const result of card.querySelectorAll("[data-check]")) {
        result.dataset.result = checks[result.dataset.check];
        result.textContent = labels[result.dataset.result];
      }
    }
  } catch {
    // The static workflow links still work without API access.
    message.textContent = labels.unavailable;
  }
}

if (typeof document !== "undefined") {
  const panel = document.querySelector("#compatibility-checks");
  // No requests to GitHub until someone asks for results.
  panel?.addEventListener("toggle", () => {
    if (panel.open) showChecks(panel);
  }, { once: true });
}
