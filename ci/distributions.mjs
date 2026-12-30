import { readFileSync } from "node:fs";

export const { targets } = JSON.parse(readFileSync(new URL("./distributions.json", import.meta.url), "utf8"));

// A release feed can supply only the version. Keep registries and the package
// installation scripts under source control, including the rolling channels.
const families = new Map([
  ["debian", ["Debian", /^\d{1,2}$/, "debian", "apt"]],
  ["ubuntu", ["Ubuntu", /^\d{2}\.(04|10)$/, "ubuntu", "apt"]],
  ["fedora", ["Fedora", /^\d{1,2}$/, "registry.fedoraproject.org/fedora", "fedora"]],
  ["kinoite", ["Fedora Kinoite", /^\d{1,2}$/, "quay.io/fedora/fedora-kinoite", "kinoite"]],
  ["neon", ["KDE neon User", /^user$/, "invent-registry.kde.org/neon/docker-images/plasma", "neon"]],
  ["opensuse", ["openSUSE Leap", /^\d{1,2}\.\d{1,2}$/, "registry.opensuse.org/opensuse/leap", "suse"]],
  ["tumbleweed", ["openSUSE Tumbleweed", /^latest$/, "registry.opensuse.org/opensuse/tumbleweed", "suse"]],
  ["arch", ["Arch Linux", /^base$/, "archlinux", "arch"]],
]);

export function target({ family, version }, experimental = false) {
  const [label, pattern, repo, recipe] = families.get(family) ?? [];
  if (typeof version !== "string" || !pattern?.test(version)) {
    throw new Error(`Unsupported container target ${family} ${version}`);
  }
  const name = /^\d/.test(version) ? `${label} ${version}` : label;
  const tag = family === "debian" ? version + "-slim" : version;
  return { name, image: `${repo}:${tag}`, recipe, experimental };
}

export const distributions = targets.map((entry) => target(entry));
