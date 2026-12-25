import { copyFile, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildKWinRelease } from "./build-kwin.mjs";
import { siteFiles, validateCatalogs } from "../site-files.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

export const publicFiles = new Map([
  ...[...siteFiles].map(([pathname, entry]) => [pathname.slice(1), entry]),
  ["_headers", { source: "_headers" }],
]);

export async function buildSite({
  destination = path.join(root, "dist/site"),
  releaseDirectory = path.join(root, "dist"),
} = {}) {
  const sourceRoot = await realpath(root);
  if (path.resolve(destination) === sourceRoot) {
    throw new Error("Refusing to build the site directly into the repository root.");
  }
  validateCatalogs({ fresh: true });
  const release = await buildKWinRelease(releaseDirectory);
  const releaseRoot = await realpath(releaseDirectory);
  await rm(destination, { recursive: true, force: true });
  for (const [pathname, entry] of publicFiles) {
    const output = path.join(destination, pathname);
    await mkdir(path.dirname(output), { recursive: true });
    if (entry.render) {
      await writeFile(output, entry.render(), "utf8");
      continue;
    }
    const { source } = entry;
    const input = source.startsWith("dist/")
      ? path.join(releaseRoot, source.slice("dist/".length))
      : path.join(sourceRoot, source);
    if (await realpath(input) !== input) throw new Error(`Refusing a symlink in site input: ${source}`);
    await copyFile(input, output);
  }
  return release;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { archive, brandedArchive, installer, launcher } = await buildSite();
  console.log(`Built ${archive}\nBranded archive: ${brandedArchive}\nInstaller: ${installer}\nLauncher: ${launcher}\nNot installed or enabled.`);
  console.log(`Static website: ${path.join(root, "dist/site")}/`);
}
