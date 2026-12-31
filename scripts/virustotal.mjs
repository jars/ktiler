import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { sha256 } from "./release.mjs";

const api = "https://ai.virustotal.com/api/v3";

// The maintainer's private VTAI header stays out of the repository, public
// site, child processes and requests to other hosts.
export async function virusTotalClient({
  config = process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), fetchUrl = fetch,
} = {}) {
  const file = join(config, "vtai/auth.header");
  const header = await readFile(file, "utf8");
  const authorization = header.trim().match(/^Authorization: (Bearer vtai_[A-Za-z0-9_-]+)$/)?.[1];
  if (!authorization) throw new Error(`Expected a VTAI Agent Token in ${file}.`);

  return async (path, body) => {
    const response = await fetchUrl(api + path, {
      redirect: "error",
      method: body ? "POST" : "GET",
      signal: AbortSignal.timeout(body ? 130000 : 40000),
      headers: {
        Authorization: authorization,
        ...(body && { "Content-Type": "application/octet-stream", "X-VTAI-Consent": "standard-v1" }),
      },
      body,
    });
    const result = await response.json();
    if (!body && response.status === 404 && result.detail?.code === "not_found") return null;
    if (!response.ok) throw new Error(`VirusTotal HTTP ${response.status} (${result.detail?.code ?? "request failed"})`);
    return result;
  };
}

function verifyReport(release, report) {
  const data = report?.data;
  if (data?.id !== release.digest) throw new Error("Missing or mismatched VirusTotal installer report.");
  if (!data.analysis_date || !data.coverage?.engines) throw new Error("VirusTotal analysis is not ready yet.");
  return data;
}

export async function checkVirusTotalReport(release, query) {
  return verifyReport(release, await query(`/files/${release.digest}`));
}

async function markUpload(digest) {
  // A dropped POST response can leave an accepted upload without an ID.
  // Keep the marker across releases and recover by hash instead of resending.
  const dir = new URL("../dist/virustotal/", import.meta.url);
  await mkdir(dir, { recursive: true });
  try {
    await writeFile(new URL(`${digest}.attempt`, dir), "", { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Error(`VirusTotal upload already attempted for ${digest}. Check its receipt before retrying.`);
  }
}

export async function scanVirusTotal(release, installer, query, { wait = delay, mark = markUpload } = {}) {
  const { digest } = release;
  if (sha256(installer) !== digest) throw new Error("Installer changed before VirusTotal submission.");

  const existing = await query(`/files/${digest}`);
  if (existing) return verifyReport(release, existing);

  const path = `/submissions/${digest}`;
  let receipt = await query(path);
  if (!receipt) {
    await mark(digest);
    receipt = await query(path, installer);
  }
  if (receipt?.sha256 !== digest) throw new Error("Missing or mismatched VirusTotal upload receipt.");
  if (receipt.status === "exists") return verifyReport(release, receipt.report);
  if (receipt.status !== "submitted" || !receipt.analysis_id) {
    throw new Error(`VirusTotal upload unconfirmed for ${digest}. Check the receipt before resubmitting.`);
  }

  let seconds = receipt.next_poll_after_seconds ?? 5;
  for (let attempt = 0; attempt < 36; attempt++) {
    await wait(seconds * 1000);
    const result = await query(`/analyses/${encodeURIComponent(receipt.analysis_id)}`);
    if (result?.sha256 !== digest || result.analysis_id !== receipt.analysis_id) {
      throw new Error("Missing or mismatched VirusTotal analysis.");
    }
    // Engine completion and Code Insight are separate. AI summaries are optional.
    if (result.status === "completed") return checkVirusTotalReport(release, query);
    seconds = result.next_poll_after_seconds ?? 5;
  }
  throw new Error(`VirusTotal analysis is still pending for ${digest}.`);
}
