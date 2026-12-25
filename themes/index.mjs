import { readFileSync } from "node:fs";
import { extname } from "node:path";
import vm from "node:vm";

const assetMime = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};

const loaderSource = readFileSync(new URL("./loader.js", import.meta.url), "utf8");
const sandbox = {};
sandbox.globalThis = sandbox;
vm.runInNewContext(loaderSource, sandbox, { filename: "themes/loader.js" });
const {
  themes: rawThemes,
  getChineseNewYearDate: rawGetChineseNewYearDate,
  getPersianNewYearDate: rawGetPersianNewYearDate,
  getEasterDate: rawGetEasterDate,
  resolveThemeForDate,
} = sandbox.__ktilerThemes;
export const getChineseNewYearDate = (year) => {
  const date = rawGetChineseNewYearDate(year);
  return date ? { ...date } : null;
};
export const getPersianNewYearDate = (year) => ({ ...rawGetPersianNewYearDate(year) });
export const getEasterDate = (year) => ({ ...rawGetEasterDate(year) });
export { resolveThemeForDate };

function createThemeEntry(name, definition) {
  const files = new Map();
  for (const asset of definition.assets ?? []) {
    if (asset.startsWith("/") || asset.includes("..")) {
      throw new Error(`Invalid theme asset path in ${name}: ${asset}`);
    }
    const mime = assetMime[extname(asset)];
    if (!mime) throw new Error(`Unsupported theme asset type in ${name}: ${asset}`);
    const source = `themes/${name}/${asset}`;
    files.set(`/${source}`, { source, mime });
  }
  return { name, files, matches: definition.matches };
}

export const siteThemes = new Map(
  Object.entries(rawThemes).map(([name, definition]) => [name, createThemeEntry(name, definition)]),
);

export const themePublicFiles = new Map([
  ["/themes/loader.js", { source: "themes/loader.js", mime: assetMime[".js"] }],
  ...[...siteThemes.values()].flatMap(({ files }) => [...files]),
]);

export function resolveThemeOverride(theme) {
  if (theme === undefined || theme === null) return null;
  if (theme === "none") return "none";
  if (typeof theme !== "string" || !siteThemes.has(theme)) {
    throw new Error(`Unknown theme "${theme}". Available themes: ${[...siteThemes.keys()].join(", ")}, none.`);
  }
  return theme;
}

export function applyThemeOverride(pathname, html, theme) {
  const override = resolveThemeOverride(theme);
  if (!override || !pathname.endsWith(".html")) return html;
  const themed = html.replace('<html lang="en">', `<html lang="en" data-theme-override="${override}">`);
  if (!themed.includes(`data-theme-override="${override}"`)) {
    throw new Error(`Could not inject data-theme-override="${override}" into ${pathname}`);
  }
  return themed;
}
