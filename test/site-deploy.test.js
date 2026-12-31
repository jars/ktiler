import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { buildSite, publicFiles } from "../scripts/build-site.mjs";
import { deploySite, verifyLive, verifySite } from "../scripts/deploy-site.mjs";
import { renderHomeHtml } from "../i18n/render.mjs";
import { defaultLocale } from "../i18n/locales.mjs";
import { siteThemes } from "../site-files.mjs";
import { parseDeployArgs } from "../scripts/deploy.mjs";
import { fixture } from "./release-fixture.mjs";

const accountId = "a".repeat(32);
const unexpectedCLI = () => assert.fail("Wrangler must not run");

test("site deploy dry run builds and checks the site without an account or Wrangler", async () => {
  let staged;
  await deploySite({
    dryRun: true,
    env: {},
    build: async (options) => {
      staged = options.destination;
      await buildSite(options);
      assert.equal((await stat(path.dirname(staged))).mode & 0o777, 0o700);
    },
    wrangler: unexpectedCLI,
  });
  await assert.rejects(stat(staged), { code: "ENOENT" });
});

test("site deploy rejects missing account, extra files, bad redirects and stale verification links before upload", async () => {
  await assert.rejects(deploySite({ env: {}, build: unexpectedCLI, wrangler: unexpectedCLI }), /Set KTILER_CLOUDFLARE_ACCOUNT_ID/);
  for (const [name, error] of [[".env", /Unexpected site output: \.env/], ["install.sh", /Unexpected site output/],
    ["_redirects", /redirects do not match/], ["it/index.html", /Wrong installer report/]]) {
    await assert.rejects(deploySite({
      dryRun: true,
      env: {},
      build: async (options) => {
        await buildSite(options);
        await writeFile(path.join(options.destination, name), "not part of the verified build");
      },
      wrangler: unexpectedCLI,
    }), error);
  }
});

test("site deploy refuses a project without the exact ktiler.org domain", async () => {
  const { fetchUrl, queryVirusTotal } = fixture();
  await assert.rejects(deploySite({
    env: { KTILER_CLOUDFLARE_ACCOUNT_ID: accountId },
    fetchUrl, queryVirusTotal,
    wrangler: (args) => {
      assert.deepEqual(args.slice(0, 4), ["pages", "project", "list", "--json"]);
      return JSON.stringify([{ "Project Name": "ktiler", "Project Domains": "ktiler.pages.dev, www.ktiler.org" }]);
    },
  }), /Refusing to deploy/);
});

test("site deploy scopes Wrangler to the configured account and stages outside the upload folder", async () => {
  const calls = [];
  const { fetchUrl, queryVirusTotal } = fixture();
  await deploySite({
    env: {
      HOME: "/home/example",
      KTILER_CLOUDFLARE_ACCOUNT_ID: accountId,
      CLOUDFLARE_API_TOKEN: "not-used",
      CLOUDFLARE_API_BASE_URL: "https://example.invalid",
      CF_API_KEY: "not-used",
      CLOUDFLARE_ACCOUNT_ID: "other-account",
      WRANGLER_LOG: "debug",
      GIT_DIR: "/unrelated/.git",
    },
    fetchUrl, queryVirusTotal,
    wrangler: (args, options) => {
      calls.push({ args, options });
      return JSON.stringify([{ "Project Name": "ktiler", "Project Domains": "ktiler.pages.dev, ktiler.org" }]);
    },
  });
  assert.equal(calls.length, 2);
  const [lookup, upload] = calls;
  const { cwd, env } = upload.options;
  assert.deepEqual(lookup.args, ["pages", "project", "list", "--json", "--env-file", path.join(cwd, "wrangler.env")]);
  assert.equal(lookup.options.capture, true);
  assert.deepEqual(upload.args, ["pages", "deploy", path.join(cwd, "site"), "--project-name", "ktiler", "--env-file", path.join(cwd, "wrangler.env")]);
  assert.deepEqual(env, {
    HOME: "/home/example", CLOUDFLARE_ACCOUNT_ID: accountId, WRANGLER_SEND_METRICS: "false",
    GIT_CEILING_DIRECTORIES: path.dirname(cwd), CI: "true",
  });
  await assert.rejects(readFile(path.join(cwd, "wrangler.env")), { code: "ENOENT" });
});

test("deploy commands select a target explicitly and validate stable release versions", () => {
  assert.deepEqual(parseDeployArgs(["release"]), { target: "release", dryRun: false, version: undefined });
  assert.deepEqual(parseDeployArgs(["website", "--dry-run", "--version", "0.1.63"]),
    { target: "website", dryRun: true, version: "0.1.63" });
  assert.deepEqual(parseDeployArgs(["--dry-run"]), parseDeployArgs(["website", "--dry-run"]));
  for (const args of [[], ["site"], ["release", "--version", "1.2.3"], ["website", "--version"],
      ["website", "--version", "1.2.3/other"], ["release", "--dry-run", "--dry-run"], ["--theme", "spring"]]) {
    assert.throws(() => parseDeployArgs(args));
  }
});

test("live check requires both the exact 302 and a matching public installer", async () => {
  const { fetchUrl, release, files } = fixture();
  await assert.rejects(verifyLive(release, async () => Response.redirect("https://example.com", 302), 1), /302/);
  files.set("install.sh", Buffer.from("different"));
  await assert.rejects(verifyLive(release, fetchUrl, 1), /checksum mismatch/);
});

test("site deploy rejects dev theme overrides and bundles automatic holiday themes without node registry files", async (t) => {
  for (const badHtml of [
    '<html lang="en" data-theme-override="christmas">',
    '<html lang="en" data-theme-year="2027">',
  ]) {
    await assert.rejects(deploySite({
      dryRun: true,
      env: {},
      build: async (options) => {
        await buildSite(options);
        await writeFile(path.join(options.destination, "index.html"), badHtml);
      },
      wrangler: unexpectedCLI,
    }), /Unexpected dev theme override in index\.html/);
  }

  const scratch = await mkdtemp(path.join(tmpdir(), "ktiler-site-build-"));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const siteDir = path.join(scratch, "site");
  const { release } = fixture();
  await buildSite({ destination: siteDir, release });
  await verifySite(siteDir, release);
  const redirects = await readFile(path.join(siteDir, "_redirects"), "utf8");
  assert.equal(redirects, `/install.sh ${release.installer} 302\n/ktiler.kwinscript ${release.direct} 302\n`);
  assert.ok(!publicFiles.has("install.sh") && !publicFiles.has("ktiler.kwinscript"));
  const html = await readFile(path.join(siteDir, "index.html"), "utf8");
  assert.ok(html.includes(`href="${release.url}"`) && html.includes(`href="${release.report}"`));
  assert.ok(html.includes(`href="${release.virusTotalReport}"`));
  const terminal = html.split('<div class="install-terminal-footer">')[0];
  assert.ok(terminal.includes(`<code>${release.digest}</code>`));
  assert.match(terminal, /class="install-checksum">\s*<span>SHA-256<\/span>/);
  assert.ok(!html.includes(release.installer));

  assert.ok(publicFiles.has("themes/loader.js"));
  assert.ok(!publicFiles.has("themes/index.mjs"));
  for (const theme of siteThemes.keys()) {
    assert.ok(publicFiles.has(`themes/${theme}/theme.css`));
    assert.ok(publicFiles.has(`themes/${theme}/theme.js`));
  }
  await assert.rejects(stat(path.join(siteDir, "themes/index.mjs")), { code: "ENOENT" });
});

test("site deploy checks the published VirusTotal hash without submitting any file", async () => {
  const { fetchUrl, queryVirusTotal, virusTotalReport } = fixture();
  virusTotalReport.data.id = "b".repeat(64);
  await assert.rejects(deploySite({
    env: { KTILER_CLOUDFLARE_ACCOUNT_ID: accountId }, fetchUrl, queryVirusTotal, wrangler: unexpectedCLI,
  }), /mismatched VirusTotal/);
});

test("a stale VirusTotal link fails verification even with a valid mlab link and visible hash", async () => {
  await assert.rejects(deploySite({
    dryRun: true,
    build: async (options) => {
      await buildSite(options);
      const file = path.join(options.destination, "ja/index.html");
      const html = await readFile(file, "utf8");
      await writeFile(file, html.replace(options.release.virusTotalReport, "https://www.virustotal.com/"));
    },
    wrangler: unexpectedCLI,
  }), /Wrong installer report or checksum for ja/);
});

test("the checksum command uses the install URL and only prints a hash", () => {
  const { release, bytes } = fixture();
  const html = renderHomeHtml(defaultLocale, release);
  const command = html.match(/<details class="system-check install-verification">[\s\S]*?<code>([^<]+)<\/code>/)[1];
  assert.equal(command, "curl -fsSL https://ktiler.org/install.sh | sha256sum");
  assert.ok(html.includes(command.replace("| sha256sum", '<span class="install-terminal-pipe">| sh</span>')));

  const shell = 'curl() { printf "%s" "$CONTENT"; }\n' + command;
  for (const content of [String(bytes[0]), "changed", ""]) {
    const result = spawnSync("sh", ["-c", shell], {
      encoding: "utf8", env: { PATH: process.env.PATH, CONTENT: content },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^[a-f0-9]{64}  -\n$/);
    assert.equal(result.stdout.startsWith(release.digest), content === String(bytes[0]));
  }
});

test("a stale visible hash fails deployment even if the mlab URL still matches", async () => {
  await assert.rejects(deploySite({
    dryRun: true,
    build: async (options) => {
      await buildSite(options);
      const file = path.join(options.destination, "index.html");
      const html = await readFile(file, "utf8");
      await writeFile(file, html.replace(`<code>${options.release.digest}</code>`, `<code>${"a".repeat(64)}</code>`));
    },
    wrangler: unexpectedCLI,
  }), /Wrong installer report or checksum for en/);
});
