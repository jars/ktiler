import { execFile } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { jobChecks, recentChecks, reuseLimit } from "../compatibility.js";
import { plan } from "./matrix.mjs";

const exec = promisify(execFile);
const validDigest = /^sha256:[0-9a-f]{64}$/;

export function linuxDigest(manifest) {
  // Ignore rebuilds for unrelated CPU architectures and provenance attestations.
  const entry = manifest.manifests
    ? manifest.manifests.find(({ platform }) => platform?.os === "linux" && platform.architecture === "amd64")
    : manifest;
  if (!validDigest.test(entry?.digest)) throw new Error("Missing Linux amd64 digest");
  return entry.digest;
}

export async function inspect(image) {
  const { stdout } = await exec("docker", [
    "buildx", "imagetools", "inspect", image, "--format", "{{json .Manifest}}",
  ], { timeout: 45000 });
  return linuxDigest(JSON.parse(stdout));
}

async function history({ GITHUB_REPOSITORY, GITHUB_REF_NAME, GITHUB_SHA, GH_TOKEN }) {
  const api = `https://api.github.com/repos/${GITHUB_REPOSITORY}/actions`;
  async function get(path) {
    const response = await fetch(api + path, {
      headers: { Authorization: `Bearer ${GH_TOKEN}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    return response.json();
  }
  const query = new URLSearchParams({
    branch: GITHUB_REF_NAME, head_sha: GITHUB_SHA, status: "completed", per_page: String(reuseLimit),
  });
  const { workflow_runs } = await get(`/workflows/compatibility.yml/runs?${query}`);
  return recentChecks(workflow_runs,
    async (id) => (await get(`/runs/${id}/jobs?per_page=100`)).jobs, GITHUB_REF_NAME, GITHUB_SHA);
}

export function verified(job, digest, experimental = false) {
  if (!validDigest.test(digest) || job?.conclusion !== "success" ||
      !job.steps?.every((step) => step.conclusion === "success")) {
    return false;
  }
  const names = job.steps.map((step) => step.name);
  const tests = experimental ? "Node tests and promotion preview" : "Node tests";
  return Boolean(jobChecks(job).versions) &&
    [`Prepare KDE packages ${digest}`, tests, "Qt configuration", "Installer suite",
      "Terminal release", "Direct archive"].every((step) => names.includes(step));
}

export async function selectTargets(rows, sha, previous, resolve = inspect) {
  const results = await Promise.allSettled(rows.map(({ image }) => resolve(image)));
  const include = [];
  const reused = [];
  const trials = [];
  const warnings = [];
  for (const [index, row] of rows.entries()) {
    const result = results[index];
    // An unresolved tag gets a real build attempt, never a reusable pass.
    const digest = validDigest.test(result.value) ? result.value : "";
    if (!digest) warnings.push(`Cannot resolve ${row.image}. Testing the tag directly.`);
    const job = previous?.jobs.find(({ name }) => name === row.name);
    const reuse = sha && previous?.run.head_sha === sha && verified(job, digest, row.experimental);
    if (reuse) {
      reused.push(job);
    } else {
      include.push({ ...row, digest });
    }
    // Retry a missed PR even if the tests were reused. Never promote an unpinned image.
    if (row.experimental && digest) {
      trials.push({ ...row, digest, previousRun: reuse ? job.run_id : undefined });
    }
  }
  return { include, reused, trials, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  const discovery = await plan(env.GITHUB_EVENT_NAME);
  let previous;
  if (env.GITHUB_EVENT_NAME === "schedule" && env.GITHUB_SHA) {
    try {
      previous = await history(env);
    } catch (error) {
      console.error(`::warning::History unavailable. Retesting all targets. ${error.message}`);
    }
  }
  const { include, reused, trials, warnings } = await selectTargets(discovery.include, env.GITHUB_SHA, previous);
  for (const message of [...discovery.warnings, ...warnings]) console.error(`::warning::${message}`);
  for (const { name, url } of discovery.retirements) {
    console.error(`::warning::Check ${name} support dates before retiring this target. ${url}`);
    if (env.GITHUB_STEP_SUMMARY) {
      appendFileSync(env.GITHUB_STEP_SUMMARY, `- [${name} reached end of life](${url}). Verify vendor support dates.\n`);
    }
  }
  if (env.GITHUB_STEP_SUMMARY && reused.length) {
    const summary = ["### Unchanged since a passing run", ""];
    for (const job of reused) {
      summary.push(`- [${job.name}](https://github.com/${env.GITHUB_REPOSITORY}/actions/runs/${job.run_id}/job/${job.id})`);
    }
    appendFileSync(env.GITHUB_STEP_SUMMARY, summary.join("\n") + "\n");
  }
  console.log(`matrix=${JSON.stringify({ include })}`);
  console.log(`build=${include.length > 0}`);
  console.log(`reused=${reused.length}`);
  console.log(`trials=${JSON.stringify(trials)}`);
}
