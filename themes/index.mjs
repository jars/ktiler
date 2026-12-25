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
  getChineseZodiac: rawGetChineseZodiac,
  getPersianNewYearDate: rawGetPersianNewYearDate,
  getEasterDate: rawGetEasterDate,
  resolveThemeForDate,
} = sandbox.__ktilerThemes;
export const getChineseNewYearDate = (year) => {
  const date = rawGetChineseNewYearDate(year);
  return date ? { ...date } : null;
};
export const getChineseZodiac = (year) => ({ ...rawGetChineseZodiac(year) });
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

export function resolveThemeYearOverride(year) {
  if (year === undefined || year === null) return null;
  const text = typeof year === "number" ? String(year) : year;
  if (typeof text !== "string" || !/^\d{4}$/.test(text)) {
    throw new Error(`Invalid year "${year}". Expected a 4-digit year (YYYY).`);
  }
  return Number(text);
}

export function applyThemeOverride(pathname, html, theme, year = null) {
  const override = resolveThemeOverride(theme);
  const resolvedYear = resolveThemeYearOverride(year);
  if ((!override && !resolvedYear) || !pathname.endsWith(".html")) return html;
  const attrs = [
    override ? ` data-theme-override="${override}"` : "",
    resolvedYear ? ` data-theme-year="${resolvedYear}"` : "",
  ].join("");
  const themed = html.replace('<html lang="en">', `<html lang="en"${attrs}>`);
  if (override && !themed.includes(`data-theme-override="${override}"`)) {
    throw new Error(`Could not inject data-theme-override="${override}" into ${pathname}`);
  }
  if (resolvedYear && !themed.includes(`data-theme-year="${resolvedYear}"`)) {
    throw new Error(`Could not inject data-theme-year="${resolvedYear}" into ${pathname}`);
  }
  return themed;
}
