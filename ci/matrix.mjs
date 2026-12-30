import { pathToFileURL } from "node:url";
import { distributions, target, targets } from "./distributions.mjs";

const kubuntu = "https://cdimage.ubuntu.com/kubuntu/releases/";
const compare = (a, b) => a.localeCompare(b, "en", { numeric: true });

async function get(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response;
}

async function kubuntuReleases(fetchUrl) {
  const index = await (await fetchUrl(kubuntu)).text();
  const versions = [...new Set([...index.matchAll(/href="(\d{2}\.(?:04|10))\/"/g)].map((match) => match[1]))];
  if (!versions.length) throw new Error("Missing Kubuntu release index");
  const latest = targets.filter((row) => row.family === "ubuntu").map((row) => row.version).sort(compare).at(-1);
  const releases = [];
  // A directory can exist months before any beta or release image.
  for (const version of versions.sort(compare).slice(-2)) {
    if (compare(version, latest) <= 0) continue;
    const root = kubuntu + version + "/";
    const listing = await (await fetchUrl(root)).text();
    for (const stage of ["release", "beta"]) {
      if (!listing.includes(`href="${stage}/"`)) continue;
      const url = root + stage + "/";
      const images = await (await fetchUrl(url)).text();
      const suffix = stage === "beta" ? "-beta" : "";
      if (images.includes(`href="kubuntu-${version}${suffix}-desktop-amd64.iso"`)) {
        releases.push({ family: "ubuntu", version, stage, url });
        break;
      }
    }
  }
  return releases;
}

async function lifecycle(family, fetchUrl) {
  const url = `https://endoflife.date/api/v1/products/${family}/`;
  const { result } = await (await fetchUrl(url)).json();
  const pattern = family === "debian" || family === "fedora" ? /^\d{1,2}$/ : /^\d{1,2}\.\d{1,2}$/;
  const releases = result.releases.filter(({ name, releaseDate, isEol }) =>
    typeof name === "string" && pattern.test(name) && typeof isEol === "boolean" && Date.parse(releaseDate) <= Date.now());
  if (!releases.length || result.name !== family) throw new Error(`Invalid lifecycle data for ${family}`);
  const changes = [];
  const newest = releases.map(({ name }) => name).sort(compare).at(-1);
  // Both Fedora products follow the same release calendar but have their
  // own images, results and promotion decisions.
  for (const product of family === "fedora" ? ["fedora", "kinoite"] : [family]) {
    const tracked = targets.filter((row) => row.family === product).map((row) => row.version);
    const latest = tracked.sort(compare).at(-1);
    if (!latest) continue;
    for (const { name: version, isEol } of releases) {
      if (tracked.includes(version) && isEol) {
        changes.push({ family: product, version, stage: "end of life", url });
      } else if (family !== "ubuntu" && !isEol && version === newest && compare(version, latest) > 0) {
        changes.push({ family: product, version, stage: "release", url });
      }
    }
  }
  return changes;
}

// A final image must earn its own pass even if the beta used the same tag.
export function trialTarget(release) {
  const row = target(release, true);
  if (release.stage === "beta") row.name += " (beta)";
  return { ...row, family: release.family, version: release.version, stage: release.stage, url: release.url };
}

export async function plan(event, fetchUrl = get) {
  const include = [...distributions];
  const retirements = [];
  const warnings = [];
  if (event === "schedule" || event === "workflow_dispatch") {
    const feeds = [kubuntuReleases(fetchUrl), ...["debian", "ubuntu", "fedora", "opensuse"].map((family) => lifecycle(family, fetchUrl))];
    for (const result of await Promise.allSettled(feeds)) {
      if (result.status === "rejected") {
        warnings.push(result.reason.message);
        continue;
      }
      for (const release of result.value) {
        if (release.stage === "end of life") {
          retirements.push({ name: target(release).name, url: release.url });
        } else {
          const candidate = trialTarget(release);
          if (!include.some((row) => row.image === candidate.image)) include.push(candidate);
        }
      }
    }
  }
  return { include, retirements, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { include, retirements, warnings } = await plan(process.env.GITHUB_EVENT_NAME);
  for (const message of warnings) console.error(`::warning::Release discovery failed. ${message}`);
  console.log(`matrix=${JSON.stringify({ include })}`);
  console.log(`retirements=${JSON.stringify(retirements)}`);
}
