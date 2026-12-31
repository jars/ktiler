import assert from "node:assert/strict";
import { assetNames, checksums, downloadUrl, inspectRelease, sha256 } from "../scripts/release.mjs";

export function fixture(version = "1.2.3") {
  const branded = Buffer.from("branded archive");
  const installer = Buffer.from(`#!/bin/sh
    version='${version}'
    download_url='https://github.com/jars/ktiler/releases/download/v${version}/ktiler-branded.kwinscript'
    archive_sha256='${sha256(branded)}'
`);
  const bytes = [installer, Buffer.from("direct archive"), branded];
  const release = inspectRelease(version, bytes);
  const files = new Map(assetNames.map((name, i) => [name, bytes[i]]));
  files.set("SHA256SUMS", Buffer.from(checksums(assetNames, bytes)));
  const metadata = {
    tag_name: release.tag, draft: false, prerelease: false, immutable: true,
    assets: [...files].map(([name, contents]) => ({
      name, browser_download_url: downloadUrl(version, name), digest: `sha256:${sha256(contents)}`, state: "uploaded",
    })),
  };
  const requests = [];
  const fetchUrl = async (url, options) => {
    requests.push(url);
    if (url === "https://api.github.com/repos/jars/ktiler/releases/latest" ||
        url === `https://api.github.com/repos/jars/ktiler/releases/tags/v${version}`) {
      return Response.json(metadata);
    }
    if (url === "https://ktiler.org/install.sh") {
      assert.equal(options.redirect, "manual");
      return Response.redirect(release.installer, 302);
    }
    if (url === "https://mlab.sh/api/v1/scan/file/bash") {
      assert.equal(options.method, "POST");
      assert.deepEqual(JSON.parse(options.body), { filename: "install.sh", content_b64: installer.toString("base64") });
      return Response.json({ status: "ok", sha256: release.digest });
    }
    if (url === `https://mlab.sh/api/v1/scan/file/bash?sha256=${release.digest}`) {
      return Response.json({ status: "ok", file: { sha256: release.digest } });
    }
    for (const [name, contents] of files) {
      if (url === downloadUrl(version, name)) return new Response(contents);
    }
    assert.fail("Unexpected request: " + url);
  };
  const virusTotalReport = {
    data: {
      id: release.digest, analysis_date: "2026-12-31T13:44:10Z", coverage: { engines: 70 },
      last_analysis_stats: { malicious: 0, suspicious: 0, undetected: 59, "type-unsupported": 11 },
      ai_insights: null,
    },
  };
  const queryVirusTotal = async (path, body) => {
    assert.equal(body, undefined);
    assert.equal(path, `/files/${release.digest}`);
    return virusTotalReport;
  };
  return { bytes, files, metadata, release, requests, fetchUrl, queryVirusTotal, virusTotalReport };
}
