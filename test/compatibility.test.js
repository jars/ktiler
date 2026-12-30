import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { distributions, target, targets } from "../ci/distributions.mjs";
import { plan } from "../ci/matrix.mjs";
import { linuxDigest, selectTargets } from "../ci/schedule.mjs";
import { jobChecks, latestChecks, recentChecks, reuseLimit } from "../compatibility.js";
import { loadCatalog, locales } from "../i18n/locales.mjs";
import { renderHelpHtml } from "../i18n/render.mjs";

test("only the 8 pm Halifax daily schedule and manual dispatch trigger the matrix", () => {
  const workflow = readFileSync(new URL("../.github/workflows/compatibility.yml", import.meta.url), "utf8");
  assert.doesNotMatch(workflow, /^  (push|pull_request):/m);
  assert.match(workflow, /cron: '0 20 \* \* \*'\s+timezone: America\/Halifax/);
  assert.match(workflow, /workflow_dispatch:/);
  const [checks, promotion] = workflow.split("  promote:");
  assert.doesNotMatch(checks, /: write/);
  assert.doesNotMatch(workflow, /issues: write/);
  assert.match(promotion, /github.event_name == 'schedule'/);
  assert.match(promotion, /github.ref == 'refs\/heads\/master'/);
  assert.match(promotion, /pull-requests: write/);
  assert.match(promotion, /node ci\/promote.mjs/);
  assert.match(checks, /node ci\/proposal.mjs[\s\S]*deploy-site.mjs --dry-run[\s\S]*ci\/run.sh ktiler-test unit/);
  assert.match(workflow, /name: Prepare KDE packages \$\{\{ matrix.digest \}\}/);
  assert.match(workflow, /if: needs.build.outputs.build == 'true'/);
  assert.equal(new Set(distributions.map(({ name }) => name)).size, distributions.length);
  assert.throws(() => target({ family: "ubuntu", version: "26.04; echo" }));
  assert.throws(() => target({ family: "debian", version: "latest" }));
  assert.throws(() => target({ family: "unknown", version: "13" }));
  for (const { recipe } of distributions) {
    assert.ok(readFileSync(new URL(`../ci/packages/${recipe}.sh`, import.meta.url), "utf8"));
  }
});

function feeds(stage) {
  // Use distant versions so adding next year's release won't invalidate the fixture.
  const old = targets.find(({ family }) => family === "debian").version;
  const data = {
    debian: [[old, true], ["99"], ["99"], ["99.1"], ["testing"]],
    ubuntu: [["99.10"]],
    fedora: [["98"], ["99", false, "2999-01-01"]],
    opensuse: [["99.2"]],
  };
  return async (url) => {
    const family = url.match(/products\/(\w+)\/$/)?.[1];
    if (family) {
      const releases = data[family].map(([name, isEol = false, releaseDate = "2000-01-01"]) =>
        ({ name, isEol, releaseDate }));
      return Response.json({ result: { name: family, releases } });
    }
    const root = "https://cdimage.ubuntu.com/kubuntu/releases/";
    const pages = {
      "": 'href="99.04/" href="99.04.1/" href="future/"',
      "99.04/": 'href="release/" href="beta/"',
      "99.04/release/": stage === "release" ? 'href="kubuntu-99.04-desktop-amd64.iso"' : 'href="snapshot-1/"',
      "99.04/beta/": stage === "beta" ? 'href="kubuntu-99.04-beta-desktop-amd64.iso"' : 'href="SHA256SUMS"',
    };
    const html = pages[url.slice(root.length)];
    assert.ok(html && url.startsWith(root), url);
    return new Response(html);
  };
}

test("discovery tests new releases of versioned families and flags end-of-life targets", async () => {
  const result = await plan("schedule", feeds("beta"));
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(result.include.slice(0, distributions.length), distributions);
  const candidates = result.include.slice(distributions.length);
  assert.ok(candidates.every(({ experimental }) => experimental));
  assert.deepEqual(candidates.map(({ image }) => image), [
    "ubuntu:99.04", "debian:99-slim", "registry.fedoraproject.org/fedora:98",
    "quay.io/fedora/fedora-kinoite:98", "registry.opensuse.org/opensuse/leap:99.2",
  ]);
  assert.deepEqual(result.retirements.map((row) => row.name), [
    "Debian " + targets.find((row) => row.family === "debian").version,
  ]);
  assert.equal(candidates[0].stage, "beta");
  assert.equal(candidates[0].name, "Ubuntu 99.04 (beta)");
  const manual = await plan("workflow_dispatch", feeds("release"));
  const release = manual.include.find((row) => row.family === "ubuntu");
  assert.equal(release.stage, "release");
  assert.notEqual(release.name, candidates[0].name);
  const preview = await plan("schedule", feeds("snapshot"));
  assert.equal(preview.include.some((row) => row.family === "ubuntu"), false);
});

test("malformed or offline discovery feeds leave the regular matrix intact", async () => {
  const result = await plan("schedule", async (url) => {
    if (url.includes("debian")) throw new Error("offline");
    return Response.json({ result: { name: "fedora", releases: [{ name: "latest" }] } });
  });
  assert.deepEqual(result.include, distributions);
  assert.deepEqual(result.retirements, []);
  assert.equal(result.warnings.length, 5);
  assert.ok(result.warnings.includes("offline"));
});

test("Help and README badges use the same job names as the regular matrix", () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const badges = [...readme.matchAll(/github\/check-runs\/jars\/ktiler\/master\?nameFilter=([^&]+)/g)];
  assert.deepEqual(badges.map((match) => decodeURIComponent(match[1])), distributions.map((row) => row.name));
  for (const locale of locales) {
    const html = renderHelpHtml(locale);
    assert.match(html, /src="\/compatibility.js"/);
    const names = [...html.matchAll(/data-distribution="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(names, distributions.map((row) => row.name));
  }
});

test("Help renders the matrix directly with localized loading text and distribution notes", () => {
  for (const locale of locales) {
    const { checks, checkSummary, checkGuiHtml } = loadCatalog(locale).help.compatibility;
    const html = renderHelpHtml(locale);
    assert.doesNotMatch(html, /id="setup"|href="#setup"/);
    const section = html.match(/<section id="compatibility"[\s\S]*?<\/section>/)[0];
    const disclosure = section.match(/<details class="system-check">[\s\S]*?<\/details>/)?.[0];
    assert.ok(disclosure?.includes(`<summary>${checkSummary}</summary>`));
    assert.ok(disclosure.includes(checkGuiHtml));
    assert.match(disclosure, /<code>plasmashell --version\necho "\$XDG_SESSION_TYPE"<\/code>/);
    assert.doesNotMatch(section, /<ul>|\/etc\/os-release/);
    assert.match(section, /<\/details>\s*<div id="compatibility-checks"/);
    assert.ok(section.includes(checks.scope));
    const ids = new Set();
    for (const [, name, card] of section.matchAll(/data-distribution="([^"]+)">([\s\S]*?)<\/dl>/g)) {
      assert.ok(card.includes(`<p data-versions>${checks.loading}</p>`));
      const info = card.match(/popovertarget="([^"]+)" aria-label="([^"]+)"/);
      if (!info) continue;
      const [, id, label] = info;
      assert.equal(label, checks.info.replace("{name}", name));
      assert.ok(!ids.has(id));
      ids.add(id);
      assert.ok(card.includes(`id="${id}" popover>`));
    }
    assert.ok(ids.size > 0);
  }
});

test("public checks show the latest completed mainline run, including failures and skipped steps", async () => {
  const jobs = [{
    name: "Debian 13", id: 34, conclusion: "failure",
    steps: [
      { name: "Native KWin 6.3.6 / Plasma 6.3.6 / ktiler 0.1.62", conclusion: "success" },
      { name: "Terminal release", conclusion: "failure" },
      { name: "Direct archive", conclusion: "skipped" },
    ],
  }];
  const run = { head_branch: "master", run_started_at: "2026-01-01T00:00:00Z", head_sha: "abc123456" };
  const report = await latestChecks(async (url, options) => {
    assert.equal(options.credentials, "omit");
    if (url.includes("/workflows/")) {
      assert.match(url, /status=completed/);
      return Response.json({ workflow_runs: [
        { ...run, id: 16, event: "pull_request" },
        { ...run, id: 15, event: "workflow_dispatch", head_branch: "test" },
        { ...run, id: 14, event: "schedule", conclusion: "failure" },
        { ...run, id: 13, event: "push", conclusion: "success" },
      ] });
    }
    assert.match(url, /runs\/14\/jobs/);
    return Response.json({ jobs });
  });
  assert.equal(report.commit, "abc1234");
  assert.equal(report.url, "https://github.com/jars/ktiler/actions/runs/14");
  assert.equal(report.jobs[0].run_id, 14);
  assert.deepEqual(jobChecks(report.jobs[0]), {
    versions: "KWin 6.3.6 · Plasma 6.3.6 · ktiler 0.1.62",
    overall: "failed", kwin: "passed", terminal: "failed", direct: "unavailable",
  });
  assert.equal(jobChecks().overall, "unavailable");
  await assert.rejects(latestChecks(async () => Response.json({ workflow_runs: [] })), /No completed/);
  await assert.rejects(latestChecks(async () => new Response("", { status: 403 })), /403/);
});

const sha = "a".repeat(40);
const digest = "sha256:" + "b".repeat(64);
const changed = "sha256:" + "c".repeat(64);
const pass = ({ name }) => ({
  name, conclusion: "success",
  steps: ["Prepare KDE packages " + digest, "Node tests", "Qt configuration", "Installer suite",
    "Native KWin 6.6.7 / Plasma 6.6.7 / ktiler 0.1.62", "Terminal release", "Direct archive"]
    .map((name) => ({ name, conclusion: "success" })),
});

test("use the Linux amd64 manifest digest, including single-platform images", () => {
  assert.equal(linuxDigest({ digest }), digest);
  assert.equal(linuxDigest({ digest: changed, manifests: [
    { platform: { os: "linux", architecture: "arm64" }, digest: changed },
    { platform: { os: "linux", architecture: "amd64" }, digest },
  ] }), digest);
  assert.throws(() => linuxDigest({ digest, manifests: [] }));
  assert.throws(() => linuxDigest({ digest: "sha256:invalid" }));
});

test("unchanged commits reuse only identical successful images, with independent retries", async () => {
  const previous = { run: { head_sha: sha }, jobs: distributions.map(pass) };
  const same = async () => digest;
  const all = await selectTargets(distributions, sha, previous, same);
  assert.deepEqual(all.include, []);
  assert.deepEqual(all.reused, previous.jobs);
  for (const history of [undefined, { ...previous, run: { head_sha: "d".repeat(40) } }]) {
    const full = await selectTargets(distributions, sha, history, same);
    assert.equal(full.include.length, distributions.length);
    assert.ok(full.include.every((row) => row.digest === digest));
  }
  const [first, second, third, fourth, fifth] = distributions;
  const one = await selectTargets(distributions, sha, previous, async (image) =>
    image === first.image ? changed : digest);
  assert.deepEqual(one.include, [{ ...first, digest: changed }]);
  previous.jobs[0].conclusion = "failure";
  previous.jobs[1].steps[0].conclusion = "skipped";
  previous.jobs[2].steps.at(-1).conclusion = "failure";
  previous.jobs[3].steps.pop();
  const retry = await selectTargets(distributions, sha, previous, async (image) => {
    if (image === fifth.image) throw new Error("Registry offline");
    return digest;
  });
  assert.deepEqual(retry.include.map((row) => row.name), [first, second, third, fourth, fifth].map((row) => row.name));
  assert.equal(retry.include.at(-1).digest, "");
  assert.equal(retry.warnings.length, 1);
});

test("carry results through quiet days without hiding failures or crossing commits", async () => {
  const runs = [4, 3, 2, 1].map((id) => ({
    id, head_branch: "master", head_sha: id === 1 ? "old" : sha, event: "schedule",
  }));
  const reuse = {
    name: "Plan and build", conclusion: "success",
    steps: [{ name: "Reuse unchanged results", conclusion: "success" }],
  };
  const [first, second] = distributions;
  const getJobs = async (id) => {
    if (id === 4) return [reuse];
    if (id === 3) return [reuse, { ...pass(first), conclusion: "failure" }];
    if (id === 2) return [reuse, pass(first), pass(second)];
    assert.fail("Requested stale jobs from another commit");
  };
  const { jobs } = await recentChecks(runs, getJobs, "master", sha);
  assert.equal(jobs.find((job) => job.name === first.name).conclusion, "failure");
  assert.equal(jobs.find((job) => job.name === second.name).run_id, 2);
  assert.equal(await recentChecks(runs, getJobs, "master", "other"), null);
  const fresh = await recentChecks(runs, async () => [], "master", sha);
  assert.deepEqual(fresh.jobs, []);
});

test("Help can still show a pass on the last day the daily planner reuses it", async () => {
  const runs = Array.from({ length: reuseLimit + 1 }, (_, i) => ({
    id: reuseLimit + 1 - i, head_sha: sha, head_branch: "master", event: "schedule",
  }));
  const report = await latestChecks(async (url) => {
    if (url.includes("/workflows/")) {
      const count = Number(new URL(url).searchParams.get("per_page"));
      return Response.json({ workflow_runs: runs.slice(0, count) });
    }
    const reused = { name: "Plan and build", conclusion: "success",
      steps: [{ name: "Reuse unchanged results", conclusion: "success" }] };
    return Response.json({ jobs: url.includes("/runs/1/jobs") ? [pass(distributions[0])] : [reused] });
  });
  assert.equal(report.jobs.find((job) => job.name === distributions[0].name)?.run_id, 1);
});
