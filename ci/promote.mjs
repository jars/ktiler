import { pathToFileURL } from "node:url";
import { jobChecks } from "../compatibility.js";
import { trialTarget } from "./matrix.mjs";
import { proposalFiles } from "./proposal.mjs";
import { verified } from "./schedule.mjs";

const repository = "jars/ktiler";
const base = "master";
const site = `https://github.com/${repository}`;

async function github(path, data) {
  const response = await fetch(`https://api.github.com/repos/${repository}${path}`, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.GH_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`${path} returned ${response.status}: ${result.message}`);
  return result;
}

function branch({ family, version, stage }) {
  return `compatibility/${family}-${version}-${stage}`;
}

async function priorReviews(request, head) {
  const query = new URLSearchParams({ state: "all", head: `jars:${head}`, base });
  return request(`/pulls?${query}`);
}

// Create a new ref only. If a previous attempt stopped between the commit and
// the PR, reuse its branch only when the entire tested tree and base match.
async function publish(request, sha, head, title, files) {
  const parent = await request(`/git/commits/${sha}`);
  const tree = await request("/git/trees", {
    base_tree: parent.tree.sha,
    tree: Object.entries(files).map(([path, content]) => ({ path, mode: "100644", type: "blob", content })),
  });
  const ref = `refs/heads/${head}`;
  const refs = await request(`/git/matching-refs/heads/${head}`);
  const existing = refs.find((item) => item.ref === ref);
  if (existing) {
    const commit = await request(`/git/commits/${existing.object.sha}`);
    if (commit.tree.sha !== tree.sha || commit.parents.length !== 1 || commit.parents[0].sha !== sha) {
      throw new Error(`Refusing to replace an existing branch: ${head}`);
    }
    return;
  }
  const commit = await request("/git/commits", { message: title, tree: tree.sha, parents: [sha] });
  await request("/git/refs", { ref, sha: commit.sha });
}

async function propose(trial, sha, job, request) {
  const { family, version, stage, digest } = trial;
  const { name, image } = trialTarget(trial);
  const head = branch(trial);
  // A closed PR declines that milestone. A final release can follow a
  // declined beta, but must not duplicate a still-open beta PR.
  const previous = await priorReviews(request, head);
  if (previous.length) return;
  if (family === "ubuntu" && stage === "release") {
    const beta = await priorReviews(request, branch({ ...trial, stage: "beta" }));
    if (beta.some((pr) => pr.state === "open")) return;
  }

  const files = proposalFiles(trial);
  const title = `Add ${name} to daily Plasma compatibility testing`;
  const url = `${site}/actions/runs/${job.run_id}/job/${job.id}`;
  const body = [
    `[Experimental tests passed](${url}) on \`${sha}\` for **${name}**.`,
    `- ${jobChecks(job).versions}`,
    `- \`${image}@${digest}\``,
    `- [Release information](${trial.url})`,
    "",
    "The proposed matrix and README passed the Node tests and the website build dry run. The container passed the Qt and installer suites, native KWin on Wayland and both install paths (`install.sh` and `.kwinscript`).",
    "",
    "Merging adds this release to the daily matrix and the README badges. The next website deployment adds its Help card in all languages. A full desktop installation remains untested.",
  ].join("\n");

  await publish(request, sha, head, title, files);
  const pr = await request("/pulls", { title, head, base, body });
  console.log(`Opened ${pr.html_url}`);
}

export async function promote(env, request = github) {
  const sha = env.GITHUB_SHA;
  if (env.GITHUB_EVENT_NAME !== "schedule" || env.GITHUB_REPOSITORY !== repository ||
      env.GITHUB_REF !== `refs/heads/${base}` || !/^[a-f0-9]{40}$/.test(sha)) {
    throw new Error("Only scheduled runs on upstream master may propose releases");
  }
  const master = await request(`/git/ref/heads/${base}`);
  if (master.object.sha !== sha) {
    console.log("Master changed during testing. Waiting for the next run.");
    return;
  }

  // A matrix with continue-on-error can be green even if an experimental
  // job failed. Check the individual job and every required step instead.
  const runs = new Map();
  const failures = [];
  for (const trial of JSON.parse(env.TRIALS)) {
    const runId = trial.previousRun ?? Number(env.GITHUB_RUN_ID);
    const { name, image } = trialTarget(trial);
    if (!Number.isSafeInteger(runId) || !trial.experimental || trial.name !== name || trial.image !== image ||
        !["release", "beta"].includes(trial.stage) || (trial.stage === "beta" && trial.family !== "ubuntu")) {
      throw new Error("Invalid experimental target");
    }
    if (!runs.has(runId)) {
      const { jobs } = await request(`/actions/runs/${runId}/jobs?filter=latest&per_page=100`);
      runs.set(runId, jobs);
    }
    const job = runs.get(runId).find((entry) => entry.name === name);
    if (job?.head_sha !== sha || job.head_branch !== base || job.run_id !== runId ||
        !Number.isSafeInteger(job.id) || job.status !== "completed" || !verified(job, trial.digest, true)) {
      console.log(`No verified pass for ${name}. Skipping promotion.`);
      continue;
    }
    try {
      await propose(trial, sha, job, request);
    } catch (error) {
      // One conflicting branch should not block another distribution's PR.
      failures.push(`${name}: ${error.message}`);
    }
  }
  if (failures.length) throw new Error(failures.join("\n"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await promote(process.env);
}
