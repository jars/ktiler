import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("./distributions.json", import.meta.url), "utf8"));
export const { targets, watchOnly } = manifest;
export const families = { ubuntu: "Ubuntu", debian: "Debian", fedora: "Fedora", opensuse: "openSUSE Leap" };

export function target({ family, version }, experimental = false) {
  // Release feeds can only select numeric versions of these two official images.
  if (!(family === "ubuntu" && /^\d{2}\.(04|10)$/.test(version)) &&
      !(family === "debian" && /^\d{1,2}$/.test(version))) {
    throw new Error(`Unsupported container target ${family} ${version}`);
  }
  return {
    name: `${families[family]} ${version}`,
    image: family === "ubuntu" ? `ubuntu:${version}` : `debian:${version}-slim`,
    experimental,
  };
}

export const distributions = targets.map((entry) => target(entry));
