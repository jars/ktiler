import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { mkdtemp, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite, publicFiles, redirects } from "./build-site.mjs";
import { locales, pageFile } from "../i18n/locales.mjs";
import { loadRelease, releaseInfo, request, sha256 } from "./release.mjs";
import { checkVirusTotalReport, virusTotalClient } from "./virustotal.mjs";

const project = "ktiler";
const domain = "ktiler.org";
const wranglerVersion = "4.166.0";

export async function verifySite(directory, release) {
  const expected = new Set(publicFiles.keys());
  async function visit(relative = "") {
    for (const entry of await readdir(path.join(directory, relative), { withFileTypes: true })) {
      const name = path.posix.join(relative, entry.name);
      if (entry.isDirectory() && [...expected].some((file) => file.startsWith(`${name}/`))) {
        await visit(name);
      } else if (!entry.isFile() || !expected.delete(name)) {
        throw new Error(`Unexpected site output: ${name}`);
      }
    }
  }
  await visit();
  if (expected.size) throw new Error(`Missing site output: ${[...expected].join(", ")}`);

  for (const name of publicFiles.keys()) {
    if (!name.endsWith(".html")) continue;
    const html = await readFile(path.join(directory, name), "utf8");
    if (/data-theme-(?:override|year)=/.test(html)) {
      throw new Error(`Unexpected dev theme override in ${name}`);
    }
  }

  if (await readFile(path.join(directory, "_redirects"), "utf8") !== redirects(release)) {
    throw new Error("Download redirects do not match the selected release.");
  }
  for (const locale of locales) {
    const html = await readFile(path.join(directory, pageFile(locale, "home")), "utf8");
    if (!html.includes(`href="${release.report}"`) || !html.includes(`href="${release.virusTotalReport}"`) ||
        !html.includes(`href="${release.url}"`) ||
        !html.includes(`<code>${release.digest}</code>`) ||
        !html.includes(`<code>curl -fsSL https://${domain}/install.sh | sha256sum</code>`)) {
      throw new Error(`Wrong installer report or checksum for ${locale.code}.`);
    }
  }
}

export async function verifyLive(release, fetchUrl = fetch, attempts = 6) {
  // Allow the new Pages deployment to reach the public hostname.
  for (let attempt = 1; ; attempt++) {
    try {
      const redirect = await fetchUrl(`https://${domain}/install.sh`, {
        redirect: "manual", signal: AbortSignal.timeout(15000), cache: "no-store",
      });
      if (redirect.status !== 302 || redirect.headers.get("location") !== release.installer) {
        throw new Error(`Expected a 302 to ${release.installer}`);
      }
      const response = await request(release.installer, {}, fetchUrl);
      if (sha256(Buffer.from(await response.arrayBuffer())) !== release.digest) {
        throw new Error("Public installer checksum mismatch");
      }
      return;
    } catch (error) {
      if (attempt >= attempts) throw new Error(`Website uploaded but live verification failed: ${error.message}`);
      await delay(5000);
    }
  }
}

function runWrangler(args, { capture, ...options }) {
  return execFileSync("npx", ["--yes", `wrangler@${wranglerVersion}`, ...args], {
    ...options, encoding: "utf8", stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
  });
}

export async function deploySite({
  dryRun = false, version, env = process.env, build = buildSite, wrangler = runWrangler,
  fetchUrl = fetch, queryVirusTotal,
} = {}) {
  const accountId = env.KTILER_CLOUDFLARE_ACCOUNT_ID;
  if (!dryRun && !/^[a-f0-9]{32}$/i.test(accountId ?? "")) {
    throw new Error("Set KTILER_CLOUDFLARE_ACCOUNT_ID to the Account ID from ktiler.org’s Cloudflare Overview.");
  }

  const offline = dryRun && version === undefined;
  const release = offline
    ? releaseInfo("0.0.0", "0".repeat(64))
    : await loadRelease(version, fetchUrl);
  if (!offline) await checkVirusTotalReport(release, queryVirusTotal ?? await virusTotalClient());
  console.log(offline ? "Offline website preview using example release metadata." : `Using ${release.url}`);

  const temporary = await mkdtemp(path.join(await realpath(tmpdir()), "ktiler-deploy-"));
  try {
    const destination = path.join(temporary, "site");
    await build({ destination, release });
    await verifySite(destination, release);
    console.log(`Verified ${publicFiles.size} public files, download redirects and localized verification instructions.`);
    if (dryRun) {
      console.log("Dry run: no Cloudflare authentication or upload attempted.");
      return;
    }

    // Use the user's Wrangler OAuth login, never an ambient Cloudflare token,
    // Wrangler override, repository env file, or inferred Git branch.
    const wranglerEnv = Object.fromEntries(Object.entries(env).filter(([key]) =>
      !/^(CF_|CLOUDFLARE_|WRANGLER_|GIT_|KTILER_CLOUDFLARE_)/i.test(key)));
    Object.assign(wranglerEnv, {
      CLOUDFLARE_ACCOUNT_ID: accountId,
      WRANGLER_SEND_METRICS: "false",
      GIT_CEILING_DIRECTORIES: path.dirname(temporary),
      CI: "true",
    });
    const envFile = path.join(temporary, "wrangler.env");
    await writeFile(envFile, "");
    const options = { cwd: temporary, env: wranglerEnv };
    const projects = JSON.parse(wrangler(["pages", "project", "list", "--json", "--env-file", envFile],
      { ...options, capture: true }));
    if (!Array.isArray(projects) || !projects.some((entry) => entry?.["Project Name"] === project
      && typeof entry["Project Domains"] === "string"
      && entry["Project Domains"].split(",").some((name) => name.trim().toLowerCase() === domain))) {
      throw new Error(`Refusing to deploy: the selected account has no ${project} Pages project serving ${domain}.`);
    }

    // Outside the Git checkout, Wrangler sends no branch and Pages uses the
    // project's configured production branch.
    console.log(`Deploying to Cloudflare Pages project ${project} (https://${domain}).`);
    wrangler(["pages", "deploy", destination, "--project-name", project, "--env-file", envFile], options);
    await verifyLive(release, fetchUrl);
    console.log(`Verified the public installer for ${release.tag} (${release.digest}).`);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

// The compatibility workflow invokes this offline check directly.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3 || process.argv[2] !== "--dry-run") throw new Error("Use bun run deploy website.");
  await deploySite({ dryRun: true });
}
