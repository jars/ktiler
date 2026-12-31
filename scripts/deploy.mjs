import { fileURLToPath } from "node:url";
import { deployRelease } from "./deploy-release.mjs";
import { deploySite } from "./deploy-site.mjs";
import { releaseTag } from "./release.mjs";

const usage = `Usage: bun run deploy release [--dry-run]
       bun run deploy website [--version X.Y.Z] [--dry-run]`;

export function parseDeployArgs(args) {
  if (args.length === 1 && args[0] === "--help") return { help: true };
  // Keep the original offline dry run available to existing contributors.
  if (args.length === 1 && args[0] === "--dry-run") args = ["website", "--dry-run"];
  const [target, ...flags] = args;
  if (target !== "website" && target !== "release") throw new Error(usage);
  let dryRun = false;
  let version;
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] === "--dry-run" && !dryRun) dryRun = true;
    else if (target === "website" && flags[i] === "--version" && version === undefined) {
      version = flags[++i];
      releaseTag(version);
    } else throw new Error(usage);
  }
  return { target, dryRun, version };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const options = parseDeployArgs(process.argv.slice(2));
    if (options.help) console.log(usage);
    else if (options.target === "release") await deployRelease(options);
    else await deploySite(options);
  } catch (error) {
    console.error(`Deploy: ${error.message}`);
    process.exitCode = 1;
  }
}
