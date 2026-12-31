import { copyFile, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { previewFiles, releaseDownloads, siteFiles, validateCatalogs } from "../site-files.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));

export function redirects(release) {
  return Array.from(releaseDownloads(release), ([from, to]) => `${from} ${to} 302\n`).join("");
}

function manifest(files) {
  return new Map([...files].map(([pathname, entry]) => [pathname.slice(1), entry]));
}

export const publicFiles = manifest(siteFiles);
publicFiles.set("_headers", { source: "_headers" });
publicFiles.set("_redirects", { render: redirects });

async function renderSite(destination, files, release) {
  const sourceRoot = await realpath(root);
  if (path.resolve(destination) === sourceRoot) {
    throw new Error("Refusing to build the site directly into the repository root.");
  }
  validateCatalogs({ fresh: true });
  await rm(destination, { recursive: true, force: true });
  for (const [pathname, entry] of files) {
    const output = path.join(destination, pathname);
    await mkdir(path.dirname(output), { recursive: true });
    if (entry.render) {
      await writeFile(output, entry.render(release), "utf8");
      continue;
    }
    const input = path.join(sourceRoot, entry.source);
    if (await realpath(input) !== input) throw new Error(`Refusing a symlink in site input: ${entry.source}`);
    await copyFile(input, output);
  }
}

export function buildSite({ destination, release }) {
  return renderSite(destination, publicFiles, release);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Keep build:site usable for an offline checkout before the first publication.
  const { buildKWinRelease } = await import("./build-kwin.mjs");
  await buildKWinRelease();
  const destination = path.join(root, "dist/site");
  await renderSite(destination, manifest(previewFiles));
  console.log(`Local preview with development downloads: ${destination}`);
}
