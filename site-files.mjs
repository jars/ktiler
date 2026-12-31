import { extname } from "node:path";
import { createGeneratedSiteFiles } from "./i18n/render.mjs";
import { locales, validateCatalogs } from "./i18n/locales.mjs";
import {
  applyThemeOverride,
  getChineseNewYearDate,
  getChineseZodiac,
  getEasterDate,
  getPersianNewYearDate,
  resolveThemeForDate,
  resolveThemeOverride,
  resolveThemeYearOverride,
  siteThemes,
  themePublicFiles,
} from "./themes/index.mjs";

export {
  applyThemeOverride,
  getChineseNewYearDate,
  getChineseZodiac,
  getEasterDate,
  getPersianNewYearDate,
  locales,
  resolveThemeForDate,
  resolveThemeOverride,
  resolveThemeYearOverride,
  siteThemes,
  validateCatalogs,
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
  ...createGeneratedSiteFiles(),
  ...[
    "404.html",
    "robots.txt",
    "site.css",
    "keycaps.css",
    "keycaps.js",
    "style.css",
    "display.css",
    "display-view.js",
    "showcase.js",
    "install-terminal.js",
    "i18n-runtime.js",
    "lang-ui.js",
    "compatibility.js",
    "window-apps.css",
    "app.js",
    "simulator.js",
    "move-tutorial.js",
    "window-previews.js",
    "engine.js",
    "ktiler-icon.png",
    "ktiler-logo-w-text.png",
    "kde-icon.png",
    "site-images/konqi.svg",
    "LICENSE.md",
    "THIRD-PARTY.md",
    "licenses/LGPL-2.1.txt",
    "licenses/kde-logo-blue-transparent-source.svg",
  ].map(toEntry),
  ...themePublicFiles,
]);

// The dev server and Cloudflare Pages use the same versioned downloads.
export function releaseDownloads(release) {
  return new Map([
    ["/install.sh", release.installer],
    ["/ktiler.kwinscript", release.direct],
  ]);
}

// Local downloads for offline previews.
export const previewFiles = new Map([
  ...siteFiles,
  toEntry(["install.sh", "dist/install.sh"]),
  toEntry(["ktiler.kwinscript", "dist/ktiler.kwinscript"]),
]);

export function parseDevCliArgs(args, { usage = "Usage: bun run dev [--theme <name|none>] [--year <YYYY>]" } = {}) {
  let help = false;
  let theme;
  let year;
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
    } else if (arg === "--year" || arg.startsWith("--year=")) {
      if (year !== undefined) throw new Error(usage);
      const value = arg === "--year" ? args[++i] : arg.slice("--year=".length);
      if (!value || value.startsWith("-")) throw new Error(usage);
      year = value;
    } else {
      throw new Error(usage);
    }
  }
  if (help && (theme !== undefined || year !== undefined)) throw new Error(usage);
  if (theme === "none" && year !== undefined) throw new Error(usage);
  return { help, theme: resolveThemeOverride(theme), year: resolveThemeYearOverride(year) };
}
