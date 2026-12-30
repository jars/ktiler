import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { distributions, target, targets } from "../ci/distributions.mjs";
import { plan } from "../ci/matrix.mjs";
import { notify } from "../ci/notify.mjs";
import { jobChecks, latestChecks } from "../compatibility.js";
import { locales } from "../i18n/locales.mjs";
import { renderHelpHtml } from "../i18n/render.mjs";

test("PRs and pushes use only their configured targets without release feeds", async () => {
  const offline = () => assert.fail("Unexpected request");
  assert.deepEqual(await plan("pull_request", offline), {
    include: targets.filter((row) => row.pullRequest).map((row) => target(row)),
    alerts: [], warnings: [],
  });
  assert.deepEqual(await plan("push", offline), { include: distributions, alerts: [], warnings: [] });
  assert.ok(targets.some((row) => row.pullRequest));
  assert.equal(new Set(distributions.map(({ name }) => name)).size, distributions.length);
  assert.throws(() => target({ family: "ubuntu", version: "26.04; echo" }));
  assert.throws(() => target({ family: "debian", version: "latest" }));
  assert.throws(() => target({ family: "unknown", version: "13" }));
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

test("discovery trials only new Ubuntu ISOs and Debian releases, with separate watch and EOL alerts", async () => {
  const result = await plan("schedule", feeds("beta"));
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(result.include, [...distributions,
    { name: "Ubuntu 99.04", image: "ubuntu:99.04", experimental: true },
    { name: "Debian 99", image: "debian:99-slim", experimental: true },
  ]);
  assert.deepEqual(result.alerts.filter((a) => !a.trial).map((a) => [a.name, a.stage]), [
    ["Debian " + targets.find((row) => row.family === "debian").version, "end of life"],
    ["Fedora 98", "release"], ["openSUSE Leap 99.2", "release"],
  ]);
  assert.equal(result.alerts.filter((a) => a.trial).length, 2);
  assert.equal(result.alerts[0].stage, "beta");
  const manual = await plan("workflow_dispatch", feeds("release"));
  assert.equal(manual.alerts[0].stage, "release");
  const preview = await plan("schedule", feeds("snapshot"));
  assert.equal(preview.alerts.some(({ name }) => name.startsWith("Ubuntu ")), false);
});

test("malformed or offline discovery feeds leave the regular matrix intact", async () => {
  const result = await plan("schedule", async (url) => {
    if (url.includes("debian")) throw new Error("offline");
    return Response.json({ result: { name: "fedora", releases: [{ name: "latest" }] } });
  });
  assert.deepEqual(result.include, distributions);
  assert.deepEqual(result.alerts, []);
  assert.equal(result.warnings.length, 5);
  assert.ok(result.warnings.includes("offline"));
});

test("release issues are deduplicated across closed issues and pages, with a new issue for the final release", async () => {
  const posts = [];
  const request = async (query, issue) => {
    if (issue) return posts.push(issue);
    assert.match(query, /state=all/);
    return query.endsWith("page=1") ? Array(100).fill({ title: "Other" }) : posts.slice();
  };
  const beta = (await plan("schedule", feeds("beta"))).alerts[0];
  const release = (await plan("schedule", feeds("release"))).alerts[0];
  await notify([beta], 42, request);
  await notify([beta, release, release], 43, request);
  assert.equal(posts.length, 2);
  assert.match(posts[0].title, /beta/);
  assert.match(posts[1].title, /release/);
  assert.match(posts[1].body, /actions\/runs\/43/);
});

test("Help and README badges use the same job names as the regular matrix", () => {
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  const badges = [...readme.matchAll(/github\/check-runs\/jars\/ktiler\/master\?nameFilter=([^&]+)/g)];
  assert.deepEqual(badges.map((match) => decodeURIComponent(match[1])), distributions.map((row) => row.name));
  for (const locale of locales) {
    const html = renderHelpHtml(locale);
    assert.match(html, /src="\/compatibility.js"/);
    for (const { name } of distributions) assert.ok(html.includes(`data-distribution="${name}"`));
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
  assert.deepEqual(jobChecks(report.jobs[0]), {
    versions: "KWin 6.3.6 · Plasma 6.3.6 · ktiler 0.1.62",
    overall: "failed", kwin: "passed", terminal: "failed", direct: "unavailable",
  });
  assert.equal(jobChecks().overall, "unavailable");
  await assert.rejects(latestChecks(async () => Response.json({ workflow_runs: [] })), /No completed/);
  await assert.rejects(latestChecks(async () => new Response("", { status: 403 })), /403/);
});
