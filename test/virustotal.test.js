import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { scanVirusTotal, virusTotalClient } from "../scripts/virustotal.mjs";
import { fixture } from "./release-fixture.mjs";

const { release, bytes: [installer], virusTotalReport } = fixture();
const { digest } = release;
const file = `/files/${digest}`;
const submission = `/submissions/${digest}`;
const receipt = { status: "submitted", sha256: digest, analysis_id: "id/+", next_poll_after_seconds: 5 };
const noUpload = { mark: assert.fail, wait: assert.fail };

test("VirusTotal receives only the tested installer and returns a report for its digest", async (t) => {
  const config = await mkdtemp(join(tmpdir(), "ktiler-vtai-"));
  t.after(() => rm(config, { recursive: true, force: true }));
  await mkdir(join(config, "vtai"));
  await writeFile(join(config, "vtai/auth.header"), "Authorization: Bearer vtai_example\n");
  let marked = false;
  const steps = [
    [file, null], [submission, null], [submission, receipt],
    ["/analyses/id%2F%2B", { ...receipt, status: "pending", analysis_status: "completed" }],
    ["/analyses/id%2F%2B", { ...receipt, status: "completed" }],
    [file, virusTotalReport],
  ];
  const query = await virusTotalClient({
    config,
    fetchUrl: async (url, options) => {
      const [path, result] = steps.shift();
      assert.equal(url, "https://ai.virustotal.com/api/v3" + path);
      assert.equal(options.redirect, "error");
      assert.equal(options.headers.Authorization, "Bearer vtai_example");
      if (result === receipt) {
        assert.ok(marked);
        assert.equal(options.method, "POST");
        assert.equal(options.headers["Content-Type"], "application/octet-stream");
        assert.equal(options.headers["X-VTAI-Consent"], "standard-v1");
        assert.deepEqual(options.body, installer);
      } else {
        assert.equal(options.method, "GET");
        assert.equal(options.body, undefined);
      }
      return result ? Response.json(result) : Response.json({ detail: { code: "not_found" } }, { status: 404 });
    },
  });
  const data = await scanVirusTotal(release, installer, query, {
    wait: ms => assert.equal(ms, 5000),
    mark: hash => { assert.equal(hash, digest); marked = true; },
  });
  assert.deepEqual(data, virusTotalReport.data);
  assert.equal(steps.length, 0);
});

test("known VirusTotal reports work without another upload or a Code Insight verdict", async () => {
  const data = await scanVirusTotal(release, installer, async path => {
    assert.equal(path, file);
    return virusTotalReport;
  }, noUpload);
  assert.equal(data.id, digest);
  assert.equal(data.ai_insights, null);
});

test("an existing receipt resumes the original analysis without another upload", async () => {
  let polls = 0;
  const query = async (path, body) => {
    assert.equal(body, undefined);
    if (path === submission) return receipt;
    if (path === file) return polls ? virusTotalReport : null;
    assert.equal(path, "/analyses/id%2F%2B");
    polls++;
    return { ...receipt, status: "completed" };
  };
  await scanVirusTotal(release, installer, query, { mark: assert.fail, wait: () => {} });
  assert.equal(polls, 1);
});

test("VirusTotal rejects changed bytes, uncertain uploads, mismatched IDs and empty results", async () => {
  await assert.rejects(scanVirusTotal(release, Buffer.from("different"), assert.fail, noUpload), /changed/);
  for (const [value, error] of [
    [{ ...receipt, status: "submission_unknown" }, /unconfirmed/],
    [{ ...receipt, sha256: "different" }, /receipt/],
    [{ ...receipt, status: "exists", report: { data: { id: "different" } } }, /mismatched/],
    [{ ...receipt, status: "exists", report: { data: { id: digest, coverage: { engines: 0 } } } }, /not ready/],
  ]) {
    const query = async path => path === submission ? value : null;
    await assert.rejects(scanVirusTotal(release, installer, query, noUpload), error);
  }
  const query = async path => path === file ? null : path === submission ? receipt : { ...receipt, analysis_id: "wrong" };
  await assert.rejects(scanVirusTotal(release, installer, query, { mark: assert.fail, wait: () => {} }), /analysis/);
});
