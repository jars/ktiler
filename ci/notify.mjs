import { pathToFileURL } from "node:url";

const repository = "jars/ktiler";

async function issues(query, data) {
  const response = await fetch(`https://api.github.com/repos/${repository}/issues${query}`, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.GH_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GitHub Issues returned ${response.status}`);
  return response.json();
}

export async function notify(alerts, runId, request) {
  // Closing an issue acknowledges that milestone, even if the release is
  // deliberately kept out of the matrix. A final release gets its own issue.
  const titles = new Set();
  for (let page = 1; ; page++) {
    const results = await request(`?creator=github-actions%5Bbot%5D&state=all&per_page=100&page=${page}`);
    for (const issue of results) titles.add(issue.title);
    if (results.length < 100) break;
  }

  for (const { name, stage, url, trial } of alerts) {
    const title = `Compatibility review for ${name} (${stage})`;
    if (titles.has(title)) continue;
    const run = `https://github.com/${repository}/actions/runs/${runId}`;
    const action = trial
      ? `Check the experimental **${name}** job in [this run](${run}). Verify the KDE versions and both install paths before adding the release to the regular matrix.`
      : stage === "end of life"
        ? "Check the vendor’s support dates and decide whether to retire this target."
        : "This distribution is watch-only. Review the KDE packages and desktop requirements before adding coverage.";
    const body = `[Release information](${url})\n\n${action}\n\n[How to update the matrix](https://github.com/${repository}/blob/master/docs/compatibility.md)`;
    await request("", { title, body });
    titles.add(title);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.GITHUB_EVENT_NAME !== "schedule" || process.env.GITHUB_REPOSITORY !== repository) {
    throw new Error("Only scheduled runs in the upstream repository may open issues");
  }
  await notify(JSON.parse(process.env.ALERTS), process.env.GITHUB_RUN_ID, issues);
}
