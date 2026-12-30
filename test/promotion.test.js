import assert from "node:assert/strict";
import test from "node:test";
import { targets } from "../ci/distributions.mjs";
import { trialTarget } from "../ci/matrix.mjs";
import { proposalFiles } from "../ci/proposal.mjs";
import { promote } from "../ci/promote.mjs";
import { selectTargets } from "../ci/schedule.mjs";

const sha = "a".repeat(40);
const digest = "sha256:" + "b".repeat(64);
const candidate = (family, version, stage = "release") => ({
  ...trialTarget({ family, version, stage, url: "https://example.org/release" }), digest,
});
const debian = candidate("debian", "99");
const beta = candidate("ubuntu", "99.04", "beta");
const final = candidate("ubuntu", "99.04");

function env(...trials) {
  return { GITHUB_EVENT_NAME: "schedule", GITHUB_REPOSITORY: "jars/ktiler", GITHUB_REF: "refs/heads/master",
    GITHUB_SHA: sha, GITHUB_RUN_ID: "42", TRIALS: JSON.stringify(trials) };
}

function pass({ name }, run = 42) {
  return {
    id: 100, name, run_id: run, head_sha: sha, head_branch: "master", status: "completed", conclusion: "success",
    steps: [`Prepare KDE packages ${digest}`, "Node tests and promotion preview", "Qt configuration", "Installer suite",
      "Native KWin 6.6.7 / Plasma 6.6.7 / ktiler 0.1.62", "Terminal release", "Direct archive"]
      .map((name) => ({ name, conclusion: "success" })),
  };
}

// Only these GitHub operations should be necessary. In particular no ref
// updates, issue writes, reviews or merges are allowed.
function repository(jobs, master = sha) {
  const pulls = [];
  const refs = [];
  const trees = [];
  const commits = [];
  async function request(path, data) {
    const url = new URL(path, "https://example.org");
    if (path === "/git/ref/heads/master") return { object: { sha: master } };
    if (path.startsWith("/actions/runs/")) {
      const id = Number(url.pathname.split("/")[3]);
      return { jobs: jobs.filter((job) => job.run_id === id) };
    }
    if (path.startsWith("/pulls?")) {
      assert.equal(url.searchParams.get("state"), "all");
      assert.equal(url.searchParams.get("base"), "master");
      return pulls.filter((pr) => url.searchParams.get("head") === "jars:" + pr.head);
    }
    if (path === "/git/commits/" + sha) return { tree: { sha: "base-tree" } };
    if (path === "/git/trees") {
      assert.equal(data.base_tree, "base-tree");
      trees.push(data.tree);
      return { sha: "proposed-tree" };
    }
    if (path.startsWith("/git/matching-refs/heads/")) return refs;
    if (path === "/git/commits") {
      assert.deepEqual(data.parents, [sha]);
      commits.push(data);
      return { sha: "proposed-commit" };
    }
    if (path === "/git/commits/proposed-commit") {
      return { tree: { sha: commits[0].tree }, parents: [{ sha }] };
    }
    if (path === "/git/refs") return refs.push({ ref: data.ref, object: { sha: data.sha } });
    if (path === "/pulls") {
      assert.ok(refs.some((item) => item.ref === "refs/heads/" + data.head));
      pulls.push({ ...data, state: "open" });
      return { html_url: "https://example.org/pull/" + pulls.length };
    }
    assert.fail(path);
  }
  return { request, pulls, refs, trees, commits };
}

test("only a verified trial creates a two-file PR with a link to the tested job", async () => {
  const repo = repository([pass(debian), { ...pass(beta), conclusion: "failure" }]);
  await promote(env(debian, beta), repo.request);
  assert.equal(repo.pulls.length, 1);
  const [pr] = repo.pulls;
  assert.equal(pr.base, "master");
  assert.match(pr.title, /Debian 99/);
  assert.match(pr.body, /actions\/runs\/42\/job\/100/);
  assert.ok(pr.body.includes(digest));
  assert.ok(pr.body.includes("KWin 6.6.7"));
  assert.deepEqual(repo.trees[0].map(({ path }) => path), ["ci/distributions.json", "README.md"]);
  const [manifest, readme] = repo.trees[0];
  const rows = JSON.parse(manifest.content).targets;
  const index = rows.findIndex((row) => row.family === "debian" && row.version === "99");
  assert.ok(index > 0);
  assert.equal(rows[index - 1].family, "debian");
  rows.splice(index, 1);
  assert.deepEqual(rows, targets);
  assert.match(readme.content, /nameFilter=Debian%2099&label=Debian%2099/);
});

test("missing, failed, skipped, unpinned and stale evidence never opens a PR", async () => {
  const good = pass(debian);
  const badSteps = structuredClone(good.steps);
  badSteps.at(-1).conclusion = "failure";
  const skipped = structuredClone(good.steps);
  skipped[2].conclusion = "skipped";
  for (const change of [
    { name: "Something else" }, { head_sha: "old" }, { head_branch: "other" },
    { conclusion: "cancelled" }, { steps: badSteps }, { steps: skipped },
    { steps: good.steps.slice(0, -1) }, { steps: good.steps.slice(1) },
  ]) {
    const repo = repository([{ ...good, ...change }]);
    await promote(env(debian), repo.request);
    assert.equal(repo.trees.length, 0);
  }
  const moved = repository([good], "new-master");
  await promote(env(debian), moved.request);
  assert.equal(moved.trees.length, 0);
  const repo = repository([good]);
  await promote(env({ ...debian, digest: "" }), repo.request);
  await promote(env({ ...debian, digest: "sha256:" + "c".repeat(64) }), repo.request);
  assert.equal(repo.trees.length, 0);
});

test("manual, fork and non-master runs cannot publish a proposal", async () => {
  for (const change of [
    { GITHUB_EVENT_NAME: "workflow_dispatch" }, { GITHUB_REPOSITORY: "other/ktiler" },
    { GITHUB_REF: "refs/heads/feature" },
  ]) {
    await assert.rejects(promote({ ...env(debian), ...change }, assert.fail), /Only scheduled/);
  }
  assert.throws(() => proposalFiles(targets[0]), /Expected a new release/);
  assert.throws(() => proposalFiles({ family: "ubuntu", version: "99.04/other" }), /Unsupported/);
});

test("reused trials can recover a missed PR, and beta results cannot qualify a final", async () => {
  const job = pass(beta, 40);
  const previous = { run: { head_sha: sha }, jobs: [job] };
  const reuse = await selectTargets([beta], sha, previous, async () => digest);
  assert.equal(reuse.include.length, 0);
  const repo = repository([job, pass(final)]);
  await promote(env(...reuse.trials), repo.request);
  assert.equal(repo.pulls.length, 1);
  assert.match(repo.pulls[0].body, /actions\/runs\/40\/job\/100/);
  const next = await selectTargets([final], sha, previous, async () => digest);
  assert.equal(next.include.length, 1);
  assert.equal(next.trials[0].previousRun, undefined);
  await promote(env(beta, final), repo.request);
  assert.equal(repo.pulls.length, 1);
  repo.pulls[0].state = "closed";
  await promote(env(...reuse.trials, final), repo.request);
  assert.equal(repo.pulls.length, 2);
  repo.pulls[1].state = "closed";
  await promote(env(final), repo.request);
  assert.equal(repo.pulls.length, 2);
  const unpinned = await selectTargets([beta], sha, previous, async () => "");
  assert.equal(unpinned.include.length, 1);
  assert.deepEqual(unpinned.trials, []);
});

test("an interrupted PR can reuse the exact proposal branch but never overwrite edits", async () => {
  const repo = repository([pass(debian)]);
  await assert.rejects(promote(env(debian), (path, data) => {
    if (path === "/pulls") throw new Error("PR permission disabled");
    return repo.request(path, data);
  }), /permission disabled/);
  assert.equal(repo.refs.length, 1);
  repo.commits[0].tree = "edited";
  await assert.rejects(promote(env(debian), repo.request), /Refusing to replace/);
  repo.commits[0].tree = "proposed-tree";
  await promote(env(debian), repo.request);
  await promote(env(debian), repo.request);
  assert.equal(repo.refs.length, 1);
  assert.equal(repo.pulls.length, 1);
});

test("a blocked branch does not prevent an independent passing release from getting a PR", async () => {
  const repo = repository([pass(debian), pass(beta)]);
  await assert.rejects(promote(env(debian, beta), (path, data) => {
    if (path === "/git/refs" && data.ref.includes("debian")) throw new Error("Branch unavailable");
    return repo.request(path, data);
  }), /Debian 99: Branch unavailable/);
  assert.equal(repo.pulls.length, 1);
  assert.match(repo.pulls[0].title, /Ubuntu 99\.04 \(beta\)/);
});
