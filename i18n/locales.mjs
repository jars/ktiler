import { readFileSync } from "node:fs";

export const SITE_ORIGIN = "https://ktiler.org";

export const locales = [
  { code: "en", slug: "", ogLocale: "en_US", nativeName: "English", dir: "ltr", file: "en.json" },
  { code: "de", slug: "de", ogLocale: "de_DE", nativeName: "Deutsch", dir: "ltr", file: "de.json" },
  { code: "es", slug: "es", ogLocale: "es_ES", nativeName: "Español", dir: "ltr", file: "es.json" },
  { code: "pt-BR", slug: "pt-br", ogLocale: "pt_BR", nativeName: "Português (Brasil)", dir: "ltr", file: "pt-br.json" },
  { code: "fr", slug: "fr", ogLocale: "fr_FR", nativeName: "Français", dir: "ltr", file: "fr.json" },
  { code: "zh-CN", slug: "zh-cn", ogLocale: "zh_CN", nativeName: "简体中文", dir: "ltr", file: "zh-cn.json" },
  { code: "ja", slug: "ja", ogLocale: "ja_JP", nativeName: "日本語", dir: "ltr", file: "ja.json" },
  { code: "pl", slug: "pl", ogLocale: "pl_PL", nativeName: "Polski", dir: "ltr", file: "pl.json" },
  { code: "it", slug: "it", ogLocale: "it_IT", nativeName: "Italiano", dir: "ltr", file: "it.json" },
  { code: "ko", slug: "ko", ogLocale: "ko_KR", nativeName: "한국어", dir: "ltr", file: "ko.json" },
  { code: "ru", slug: "ru", ogLocale: "ru_RU", nativeName: "Русский", dir: "ltr", file: "ru.json" },
  { code: "sv", slug: "sv", ogLocale: "sv_SE", nativeName: "Svenska", dir: "ltr", file: "sv.json" },
];

export const defaultLocale = locales[0];
export const localesByCode = new Map(locales.map((locale) => [locale.code, locale]));

export function pagePath(locale, page) {
  const prefix = locale.slug ? `/${locale.slug}` : "";
  if (page === "home") return `${prefix}/`;
  return `${prefix}/${page}/`;
}

export function pageFile(locale, page) {
  const prefix = locale.slug ? `${locale.slug}/` : "";
  if (page === "home") return `${prefix}index.html`;
  return `${prefix}${page}/index.html`;
}

export function llmsPath(locale) {
  return locale.slug ? `/${locale.slug}/llms.txt` : "/llms.txt";
}

export function llmsFile(locale) {
  return locale.slug ? `${locale.slug}/llms.txt` : "llms.txt";
}

export function pageUrl(locale, page) {
  return `${SITE_ORIGIN}${pagePath(locale, page)}`;
}

const catalogCache = new Map();

export function loadCatalog(localeOrCode, { fresh = false } = {}) {
  const locale = typeof localeOrCode === "string" ? localesByCode.get(localeOrCode) : localeOrCode;
  if (!locale) throw new Error(`Unknown locale: ${localeOrCode}`);
  if (!fresh && catalogCache.has(locale.code)) return catalogCache.get(locale.code);
  const data = JSON.parse(readFileSync(new URL(`./${locale.file}`, import.meta.url), "utf8"));
  catalogCache.set(locale.code, data);
  return data;
}

const placeholderPattern = /\{([a-zA-Z0-9_]+)\}/g;

function extractPlaceholders(value) {
  return [...value.matchAll(placeholderPattern)].map((match) => match[1]).sort();
}

function compareStructure(base, candidate, localeCode, pathPrefix = "") {
  const errors = [];
  if (typeof base !== typeof candidate || Array.isArray(base) !== Array.isArray(candidate)) {
    errors.push(`${localeCode}:${pathPrefix || "<root>"} type mismatch`);
    return errors;
  }
  if (typeof base === "string") {
    if (!candidate.trim()) {
      errors.push(`${localeCode}:${pathPrefix} is empty`);
    }
    const expected = extractPlaceholders(base);
    const actual = extractPlaceholders(candidate);
    if (expected.join(",") !== actual.join(",")) {
      errors.push(`${localeCode}:${pathPrefix} placeholder mismatch (expected [${expected.join(", ")}], got [${actual.join(", ")}])`);
    }
    return errors;
  }
  if (Array.isArray(base)) {
    if (base.length !== candidate.length) {
      errors.push(`${localeCode}:${pathPrefix} length mismatch (expected ${base.length}, got ${candidate.length})`);
      return errors;
    }
    for (let i = 0; i < base.length; i++) {
      errors.push(...compareStructure(base[i], candidate[i], localeCode, `${pathPrefix}[${i}]`));
    }
    return errors;
  }
  if (base && typeof base === "object") {
    const baseKeys = Object.keys(base).sort();
    const candidateKeys = Object.keys(candidate).sort();
    for (const key of baseKeys) {
      if (!(key in candidate)) {
        errors.push(`${localeCode}:${pathPrefix ? `${pathPrefix}.` : ""}${key} missing`);
      } else {
        errors.push(...compareStructure(base[key], candidate[key], localeCode, pathPrefix ? `${pathPrefix}.${key}` : key));
      }
    }
    for (const key of candidateKeys) {
      if (!(key in base)) {
        errors.push(`${localeCode}:${pathPrefix ? `${pathPrefix}.` : ""}${key} unexpected`);
      }
    }
  }
  return errors;
}

export function validateCatalogs({ fresh = false } = {}) {
  const base = loadCatalog(defaultLocale, { fresh });
  const errors = [];
  for (const locale of locales) {
    const catalog = loadCatalog(locale, { fresh });
    if (locale.code !== defaultLocale.code) {
      errors.push(...compareStructure(base, catalog, locale.code));
    }
  }
  if (errors.length) {
    throw new Error(`Invalid i18n catalogs:\n- ${errors.join("\n- ")}`);
  }
  return true;
}
