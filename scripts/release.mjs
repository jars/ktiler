import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const repository = "jars/ktiler";
export const github = `https://github.com/${repository}`;
export const assetNames = ["install.sh", "ktiler.kwinscript", "ktiler-branded.kwinscript"];
const scanApi = "https://mlab.sh/api/v1/scan/file/bash";
export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function releaseTag(version) {
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`Invalid release version: ${version}`);
  }
  return `v${version}`;
}

export function downloadUrl(version, name) {
  return `${github}/releases/download/${releaseTag(version)}/${name}`;
}

// Public release assets have distinct basenames. The installer also supports
// an unpacked local build, where the branded archive lives under releases/.
export function localAssets(version) {
  releaseTag(version);
  return ["install.sh", "ktiler.kwinscript", `releases/${version}/ktiler.kwinscript`];
}

export function checksums(names, bytes) {
  return names.map((name, i) => `${sha256(bytes[i])}  ${name}\n`).join("");
}

export function inspectRelease(version, bytes) {
  const [installer, direct, branded] = bytes;
  if (installer.length > 1024 * 1024) throw new Error("Installer exceeds mlab's 1 MiB limit.");
  const text = installer.toString("utf8");
  if (!text.startsWith("#!/bin/sh\n") || !direct.length || !branded.length ||
      text.match(/^    version='([^']+)'$/m)?.[1] !== version ||
      text.match(/^    download_url='([^']+)'$/m)?.[1] !== downloadUrl(version, assetNames[2]) ||
      text.match(/^    archive_sha256='([^']+)'$/m)?.[1] !== sha256(branded)) {
    throw new Error("The installer version, download URL or checksum does not match the release.");
  }
  return releaseInfo(version, sha256(installer));
}

export function releaseInfo(version, digest) {
  const tag = releaseTag(version);
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error("Invalid installer SHA-256.");
  return {
    version, tag, digest,
    url: `${github}/releases/tag/${tag}`,
    installer: downloadUrl(version, assetNames[0]),
    direct: downloadUrl(version, assetNames[1]),
    report: `https://mlab.sh/scan/start/bash/${digest}`,
    virusTotalReport: `https://www.virustotal.com/gui/file/${digest}/detection`,
  };
}

export async function readBuild(directory, version) {
  const bytes = await Promise.all(localAssets(version).map(name => readFile(path.join(directory, name))));
  return { bytes, release: inspectRelease(version, bytes) };
}

export async function request(url, options = {}, fetchUrl = fetch) {
  const response = await fetchUrl(url, { signal: AbortSignal.timeout(30000), ...options });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response;
}

export async function checkReport(release, fetchUrl = fetch) {
  // The public HTML page also returns 200 for nonexistent reports.
  const result = await (await request(`${scanApi}?sha256=${release.digest}`, { redirect: "error" }, fetchUrl)).json();
  if (result.status !== "ok" || result.file?.sha256 !== release.digest) {
    throw new Error("The public mlab report does not match install.sh.");
  }
}

export async function scanInstaller(release, installer, fetchUrl = fetch) {
  if (sha256(installer) !== release.digest) throw new Error("Installer changed before scanning.");
  const result = await (await request(scanApi, {
    method: "POST", redirect: "error", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: "install.sh", content_b64: installer.toString("base64") }),
  }, fetchUrl)).json();
  if (result.status !== "ok" || result.sha256 !== release.digest) {
    throw new Error("mlab did not acknowledge the exact installer SHA-256.");
  }
  await checkReport(release, fetchUrl);
}

export function verifyAssets(metadata, version, bytes) {
  if (metadata.tag_name !== releaseTag(version) || metadata.immutable !== true ||
      metadata.draft !== false || metadata.prerelease !== false) {
    throw new Error("Expected a published, stable, immutable GitHub release.");
  }
  const names = [...assetNames, "SHA256SUMS"];
  const expected = [...bytes, checksums(assetNames, bytes)];
  for (const [index, name] of names.entries()) {
    const asset = metadata.assets.find(item => item.name === name);
    if (asset?.state !== "uploaded" || asset.digest !== `sha256:${sha256(expected[index])}` ||
        asset.browser_download_url !== downloadUrl(version, name)) {
      throw new Error(`Missing or mismatched GitHub release asset: ${name}`);
    }
  }
}

export async function loadRelease(version, fetchUrl = fetch) {
  const endpoint = version === undefined ? "latest" : `tags/${releaseTag(version)}`;
  const url = `https://api.github.com/repos/${repository}/releases/${endpoint}`;
  const response = await fetchUrl(url, { signal: AbortSignal.timeout(30000) });
  if (response.status === 404) {
    throw new Error(`No published release found at ${url}. Run bun run deploy release first or select an existing version.`);
  }
  if (!response.ok) throw new Error(`GitHub release lookup returned HTTP ${response.status}.`);
  const metadata = await response.json();
  version ??= metadata.tag_name?.slice(1);
  // Resolve "latest" once. Construct all download URLs from our own repo and tag.
  const files = await Promise.all([...assetNames, "SHA256SUMS"].map(async name => {
    const response = await request(downloadUrl(version, name), {}, fetchUrl);
    return Buffer.from(await response.arrayBuffer());
  }));
  const bytes = files.slice(0, assetNames.length);
  verifyAssets(metadata, version, bytes);
  if (files.at(-1).toString("utf8") !== checksums(assetNames, bytes)) {
    throw new Error("Published SHA256SUMS does not match the release files.");
  }
  const release = inspectRelease(version, bytes);
  await checkReport(release, fetchUrl);
  return release;
}
