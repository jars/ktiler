import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  assetNames, checksums, github, localAssets, readBuild, releaseTag, repository, scanInstaller, verifyAssets,
} from "./release.mjs";
import { scanVirusTotal, virusTotalClient } from "./virustotal.mjs";

const workflow = "compatibility.yml";
const root = new URL("../", import.meta.url);
const repo = ["--repo", repository];

function command(program, args, stream = false) {
  return execFileSync(program, args, {
    cwd: root, encoding: "utf8", stdio: stream ? "inherit" : ["ignore", "pipe", "inherit"],
  })?.trim();
}

// Only the maintainer's CLI can publish. The workflow keeps its existing
// read-only build and test permissions, including during normal manual runs.
export async function deployRelease({ dryRun = false, run = command, fetchUrl = fetch, queryVirusTotal } = {}) {
  const { version } = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
  const tag = releaseTag(version);
  const commit = dryRun ? undefined : run("git", ["rev-parse", "HEAD"]);
  const temporary = await mkdtemp(path.join(tmpdir(), "ktiler-release-"));
  const build = path.join(temporary, "build");
  const api = (endpoint, ...args) => JSON.parse(run("gh", [
    "api", `repos/${repository}/${endpoint}`, "-H", "X-GitHub-Api-Version: 2026-03-10", ...args,
  ]));
  function preflight() {
    if (run("git", ["status", "--porcelain"]) || api("branches/master").commit.sha !== commit) {
      throw new Error("Commit and push the release changes to jars/ktiler master first.");
    }
    if (api("immutable-releases").enabled !== true) {
      throw new Error(`Enable release immutability in ${github}/settings before publishing.`);
    }
    if (api(`git/matching-refs/tags/${tag}`).some(item => item.ref === `refs/tags/${tag}`)) {
      throw new Error(`Tag ${tag} already exists. Bump the version before releasing.`);
    }
  }

  try {
    if (dryRun) {
      const { buildKWinRelease } = await import("./build-kwin.mjs");
      await buildKWinRelease(build);
    } else {
      preflight();
      queryVirusTotal ??= await virusTotalClient();
      const dispatch = api(`actions/workflows/${workflow}/dispatches`, "-f", "ref=master");
      const id = dispatch.workflow_run_id;
      if (!Number.isSafeInteger(id) || id <= 0) throw new Error("GitHub did not identify the dispatched run.");
      console.log(`Testing ${tag} at ${github}/actions/runs/${id}`);
      run("gh", ["run", "watch", String(id), "--exit-status", "--interval", "15", ...repo], true);
      const result = api(`actions/runs/${id}`);
      if (result.head_sha !== commit || result.head_branch !== "master" ||
          result.path !== `.github/workflows/${workflow}` || result.event !== "workflow_dispatch" ||
          result.conclusion !== "success") {
        throw new Error("Expected a successful compatibility run for the exact release commit.");
      }
      run("gh", ["run", "download", String(id), "--name", "ktiler-release", "--dir", build, ...repo]);
    }

    const { bytes, release } = await readBuild(build, version);
    if (!dryRun && await readFile(path.join(build, "SHA256SUMS"), "utf8") !== checksums(localAssets(version), bytes)) {
      throw new Error("Downloaded files do not match the checksums used in the compatibility tests.");
    }
    const output = path.join(temporary, "publish");
    await mkdir(output);
    const files = [...assetNames, "SHA256SUMS"].map(name => path.join(output, name));
    const sums = checksums(assetNames, bytes);
    await Promise.all([...bytes, sums].map((contents, i) => writeFile(files[i], contents)));
    run("sh", ["-n", files[0]]);
    console.log(`ktiler ${tag}\n${sums}`);
    if (dryRun) {
      console.log("Dry run: local build only. No GitHub workflow, scanner submissions or publication.");
      return;
    }

    // The branch or release settings can change while the matrix is running.
    preflight();
    await scanInstaller(release, bytes[0], fetchUrl);
    console.log(`mlab installer report: ${release.report}`);
    const report = await scanVirusTotal(release, bytes[0], queryVirusTotal);
    console.log(`VirusTotal installer report: ${release.virusTotalReport}`);
    const insight = report.ai_insights?.find(item => item.source === "code_insight");
    console.log("Code Insight", insight?.verdict ?? "unavailable");
    const notes = [
      `[Installer report on mlab](${release.report}) · [Installer report on VirusTotal](${release.virusTotalReport})`,
      `Installer SHA-256: \`${release.digest}\``,
    ].join("\n\n");
    preflight();
    // gh creates a draft, uploads every asset, then publishes the release.
    run("gh", ["release", "create", tag, ...repo, "--target", commit,
      "--title", `ktiler ${tag}`, "--notes", notes, ...files], true);
    verifyAssets(api(`releases/tags/${tag}`), version, bytes);
    console.log(`Verified ${release.url}. Run bun run deploy website to update ktiler.org.`);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}
