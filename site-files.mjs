import { extname } from "node:path";
import { readFileSync } from "node:fs";
import {
  applyThemeOverride,
  getChineseNewYearDate,
  getEasterDate,
  getPersianNewYearDate,
  resolveThemeForDate,
  resolveThemeOverride,
  siteThemes,
  themePublicFiles,
} from "./themes/index.mjs";

const { KPlugin: { Version: version } } = JSON.parse(readFileSync(new URL("./kwin/metadata.json", import.meta.url)));
export const brandedArchive = `releases/${version}/ktiler.kwinscript`;
export {
  applyThemeOverride,
  getChineseNewYearDate,
  getEasterDate,
  getPersianNewYearDate,
  resolveThemeForDate,
  resolveThemeOverride,
  siteThemes,
};

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".kwinscript": "application/zip",
  ".sh": "text/plain; charset=utf-8",
};

const toEntry = (file) => {
  const [output, source = output] = Array.isArray(file) ? file : [file];
  return [`/${output}`, { source, mime: mime[extname(output)] }];
};

export const siteFiles = new Map([
  ...[
    "index.html",
    "404.html",
    "help/index.html",
    "simulator/index.html",
    "robots.txt",
    "llms.txt",
    "sitemap.xml",
    "site.css",
    "keycaps.css",
    "keycaps.js",
    "style.css",
    "display.css",
    "display-view.js",
    "showcase.js",
    "install-terminal.js",
    "window-apps.css",
    "app.js",
    "simulator.js",
    "move-tutorial.js",
    "window-previews.js",
    "engine.js",
    "ktiler-icon.png",
    "ktiler-logo-w-text.png",
    "kde-icon.png",
    "LICENSE.md",
    "THIRD-PARTY.md",
    "licenses/LGPL-2.1.txt",
    "licenses/kde-logo-blue-transparent-source.svg",
    ["install.sh", "dist/install.sh"],
    ["ktiler.kwinscript", "dist/ktiler.kwinscript"],
    [brandedArchive, `dist/${brandedArchive}`],
  ].map(toEntry),
  ...themePublicFiles,
]);

export function parseDevCliArgs(args, { usage = "Usage: bun run dev [--theme <name|none>]" } = {}) {
  let help = false;
  let theme;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help") {
      if (help) throw new Error(usage);
      help = true;
    } else if (arg === "--theme" || arg.startsWith("--theme=")) {
      if (theme !== undefined) throw new Error(usage);
      const value = arg === "--theme" ? args[++i] : arg.slice("--theme=".length);
      if (!value || value.startsWith("-")) throw new Error(usage);
      theme = value;
    } else {
      throw new Error(usage);
    }
  }
  if (help && theme !== undefined) throw new Error(usage);
  return { help, theme: resolveThemeOverride(theme) };
}
