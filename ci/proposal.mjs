import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { target, targets } from "./distributions.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");

function badge(row) {
  const { name } = target(row);
  const label = encodeURIComponent(name);
  return `[![${name}](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=${label}&label=${label})](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)`;
}

// Apply the same two insertions in the read-only test job and the PR job.
// Refuse to rewrite unrelated rows or a manually edited badge.
function insert(path, anchor, addition, separator = "") {
  const source = read(path);
  const [before, after, duplicate] = source.split(anchor);
  if (after === undefined || duplicate !== undefined || source.includes(addition)) {
    throw new Error(`Cannot safely insert after ${anchor} in ${path}`);
  }
  return before + anchor + separator + "\n" + addition + after;
}

export function proposalFiles({ family, version }) {
  const row = { family, version };
  target(row);
  const previous = targets.findLast((entry) => entry.family === family);
  if (!previous || !/^\d/.test(version) || targets.some((entry) => entry.family === family &&
    entry.version.localeCompare(version, "en", { numeric: true }) >= 0)) {
    throw new Error(`Expected a new release of a tracked family: ${family} ${version}`);
  }

  const line = (item) => `    { "family": "${item.family}", "version": "${item.version}" }`;
  return {
    "ci/distributions.json": insert("ci/distributions.json", line(previous), line(row), ","),
    "README.md": insert("README.md", badge(previous), badge(row)),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [path, contents] of Object.entries(proposalFiles(JSON.parse(process.env.TRIAL)))) {
    writeFileSync(new URL(path, root), contents);
    console.log(`Previewing ${path}`);
  }
}
