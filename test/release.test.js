import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { buildKWinRelease } from "../scripts/build-kwin.mjs";
import { deployRelease } from "../scripts/deploy-release.mjs";
import { assetNames, checkReport, checksums, inspectRelease, loadRelease, readBuild, scanInstaller, sha256 } from "../scripts/release.mjs";
import { fixture } from "./release-fixture.mjs";

const version = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const commit = "c".repeat(40);

function simulate({ drift = false, existing = false, enabled = true, tamper = false, outcome = "success" } = {}) {
  const data = fixture(version);
  const calls = [];
  const run = (program, args) => {
    calls.push([program, ...args]);
    if (program === "git") return args[0] === "status" ? "" : commit;
    if (program === "sh") return assert.equal(args[0], "-n");
    assert.equal(program, "gh");
    if (args[0] === "api") {
      assert.ok(args[1].startsWith("repos/jars/ktiler/"));
      const endpoint = args[1].slice("repos/jars/ktiler/".length);
      if (endpoint === "immutable-releases") return JSON.stringify({ enabled });
      if (endpoint === "branches/master") return JSON.stringify({ commit: { sha: commit } });
      if (endpoint === `git/matching-refs/tags/v${version}`) {
        return JSON.stringify(existing ? [{ ref: `refs/tags/v${version}` }] : []);
      }
      if (endpoint === "actions/workflows/compatibility.yml/dispatches") {
        assert.ok(args.includes("ref=master"));
        return JSON.stringify({ workflow_run_id: 42 });
      }
      if (endpoint === "actions/runs/42") {
        return JSON.stringify({ head_sha: drift ? "d".repeat(40) : commit, head_branch: "master",
          path: ".github/workflows/compatibility.yml", event: "workflow_dispatch", conclusion: outcome });
      }
      if (endpoint === `releases/tags/v${version}`) return JSON.stringify(data.metadata);
    }
    assert.equal(args[args.indexOf("--repo") + 1], "jars/ktiler");
    if (args[0] === "run") {
      assert.equal(args[2], "42");
      if (args[1] === "watch") return assert.ok(args.includes("--exit-status"));
      assert.equal(args[1], "download");
      assert.equal(args[args.indexOf("--name") + 1], "ktiler-release");
      const dir = args[args.indexOf("--dir") + 1];
      mkdirSync(path.join(dir, "releases", version), { recursive: true });
      const sums = ["install.sh", "ktiler.kwinscript", `releases/${version}/ktiler.kwinscript`].map((name, i) => {
        writeFileSync(path.join(dir, name), data.bytes[i]);
        return `${sha256(data.bytes[i])}  ${name}\n`;
      });
      writeFileSync(path.join(dir, "SHA256SUMS"), sums.join(""));
      if (tamper) writeFileSync(path.join(dir, "ktiler.kwinscript"), "tampered");
      return;
    }
    if (args[0] === "release") {
      assert.equal(data.requests.length, 2, "Both mlab checks precede publication");
      assert.deepEqual(args.slice(0, 3), ["release", "create", `v${version}`]);
      assert.equal(args[args.indexOf("--target") + 1], commit);
      assert.ok(args[args.indexOf("--notes") + 1].includes(data.release.report));
      assert.ok(args[args.indexOf("--notes") + 1].includes(data.release.virusTotalReport));
      assert.deepEqual(args.slice(-4).map(file => path.basename(file)), [...data.files.keys()]);
      for (const file of args.slice(-4)) assert.deepEqual(readFileSync(file), data.files.get(path.basename(file)));
      return;
    }
    assert.fail(args.join(" "));
  };
  return { ...data, run, calls };
}

test("the installer and both KWin archives keep their checksums across New Year", async (t) => {
  const temporary = mkdtempSync(path.join(tmpdir(), "ktiler-release-test-"));
  t.after(() => rmSync(temporary, { recursive: true, force: true }));
  async function buildChecksums(name) {
    const directory = path.join(temporary, name);
    await buildKWinRelease(directory);
    const { bytes } = await readBuild(directory, version);
    return checksums(assetNames, bytes);
  }

  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2027, 11, 31) });
  const before = await buildChecksums("before");
  t.mock.timers.setTime(Date.UTC(2028, 0, 2));
  assert.equal(await buildChecksums("after"), before);
});

test("publish only the exact three tested files and the corresponding public checksum list", async () => {
  const { run, calls, fetchUrl, requests, queryVirusTotal } = simulate();
  await deployRelease({ run, fetchUrl, queryVirusTotal });
  assert.equal(calls.filter(([, action]) => action === "release").length, 1);
  assert.equal(requests[0], "https://mlab.sh/api/v1/scan/file/bash");
  assert.match(requests[1], /bash\?sha256=[0-9a-f]{64}$/);
});

test("never submit or publish a stale, mutable, failed, duplicate or altered build", async () => {
  for (const [options, reason] of [
    [{ enabled: false }, /immutability/], [{ existing: true }, /already exists/],
    [{ drift: true }, /exact release commit/], [{ outcome: "failure" }, /successful compatibility/],
    [{ tamper: true }, /checksums used/],
  ]) {
    const { run, calls, fetchUrl, requests } = simulate(options);
    await assert.rejects(deployRelease({ run, fetchUrl, queryVirusTotal: assert.fail }), reason);
    assert.deepEqual(requests, []);
    assert.ok(!calls.some(([, action]) => action === "release"));
  }
});

test("mlab must confirm submission and provide a public report for the exact file", async () => {
  const { release, bytes, run, calls, fetchUrl } = simulate();
  const wrong = async () => Response.json({ status: "ok", sha256: "0".repeat(64) });
  await assert.rejects(scanInstaller(release, bytes[0], wrong), /exact installer/);
  await assert.rejects(checkReport(release, async () => new Response("", { status: 404 })), /404/);
  await assert.rejects(deployRelease({ run, queryVirusTotal: assert.fail, fetchUrl: (url, opts) =>
    opts.method === "POST" ? fetchUrl(url, opts) : wrong() }), /public mlab report/);
  assert.ok(!calls.some(([, action]) => action === "release"));
});

test("a mismatched VirusTotal report stops publication after the mlab checks", async () => {
  const { run, calls, fetchUrl, requests, queryVirusTotal, virusTotalReport } = simulate();
  virusTotalReport.data.id = "0".repeat(64);
  await assert.rejects(deployRelease({ run, fetchUrl, queryVirusTotal }), /mismatched VirusTotal/);
  assert.equal(requests.length, 2);
  assert.ok(!calls.some(([, action]) => action === "release"));
});

test("website resolves latest once or uses an explicit stable tag and checks published files", async () => {
  for (const selected of [undefined, "1.2.3"]) {
    const { fetchUrl, requests, release } = fixture();
    assert.deepEqual(await loadRelease(selected, fetchUrl), release);
    assert.equal(requests[0], "https://api.github.com/repos/jars/ktiler/releases/" +
      (selected ? "tags/v1.2.3" : "latest"));
    assert.equal(requests.filter(url => url.includes("/releases/download/v1.2.3/")).length, 4);
    assert.ok(requests.at(-1).endsWith("?sha256=" + release.digest));
  }
});

test("website refuses inconsistent release metadata, files, installer pins and checksums", async () => {
  for (const overrides of [{ immutable: false }, { draft: true }, { prerelease: true }, { tag_name: "v1.2.4" }]) {
    const { fetchUrl, metadata } = fixture();
    Object.assign(metadata, overrides);
    await assert.rejects(loadRelease("1.2.3", fetchUrl), /immutable/);
  }
  const { files, fetchUrl, bytes } = fixture();
  for (const [name, original] of files) {
    files.set(name, Buffer.from("different"));
    await assert.rejects(loadRelease(undefined, fetchUrl), /mismatch|does not match/);
    files.set(name, original);
  }
  assert.throws(() => inspectRelease("1.2.3", [bytes[0], bytes[1], Buffer.from("another archive")]), /checksum/);
  assert.throws(() => inspectRelease("1.2.3", [
    Buffer.from(bytes[0].toString().replace("github.com", "example.org")), ...bytes.slice(1),
  ]), /download URL/);
});
