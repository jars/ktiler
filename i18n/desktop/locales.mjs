import { readFileSync } from "node:fs";
import { locales } from "../locales.mjs";
import { compileMo } from "../mo.mjs";

export const KWIN_TRANSLATION_DOMAIN = "kwin_script_ktiler";

export const desktopLocales = locales.map((locale) => ({
  ...locale,
  kdeCode: locale.code.replace("-", "_"),
}));

export const translatedDesktopLocales = desktopLocales.filter((locale) => locale.code !== "en");
const desktopLocalesByCode = new Map(desktopLocales.map((locale) => [locale.code, locale]));
const catalogCache = new Map();

export function loadDesktopCatalog(localeOrCode, { fresh = false } = {}) {
  const locale = typeof localeOrCode === "string"
    ? desktopLocalesByCode.get(localeOrCode)
    : localeOrCode;
  if (!locale) throw new Error(`Unknown desktop locale: ${localeOrCode}`);
  if (!fresh && catalogCache.has(locale.code)) return catalogCache.get(locale.code);
  const data = JSON.parse(readFileSync(new URL(`./${locale.file}`, import.meta.url), "utf8"));
  catalogCache.set(locale.code, data);
  return data;
}

const placeholderPattern = /\{([a-zA-Z0-9_]+)\}/g;
const extractPlaceholders = (value) => [...value.matchAll(placeholderPattern)].map((m) => m[1]).sort();

function compareDesktopCatalog(base, candidate, localeCode, prefix = "") {
  const errors = [];
  if (typeof base !== typeof candidate || Array.isArray(base) !== Array.isArray(candidate)) {
    errors.push(`${localeCode}:${prefix || "<root>"} type mismatch`);
    return errors;
  }
  if (typeof base === "string") {
    if (!candidate.trim()) errors.push(`${localeCode}:${prefix} is empty`);
    const expected = extractPlaceholders(base);
    const actual = extractPlaceholders(candidate);
    if (expected.join(",") !== actual.join(",")) {
      errors.push(`${localeCode}:${prefix} placeholder mismatch`);
    }
    return errors;
  }
  if (Array.isArray(base)) {
    if (candidate.length === 0) errors.push(`${localeCode}:${prefix} array is empty`);
    for (const item of candidate) {
      if (typeof item !== "string" || !item.trim()) {
        errors.push(`${localeCode}:${prefix} contains empty/non-string item`);
      }
    }
    return errors;
  }
  if (base && typeof base === "object") {
    for (const key of Object.keys(base)) {
      if (!(key in candidate)) {
        errors.push(`${localeCode}:${prefix ? `${prefix}.` : ""}${key} missing`);
      } else {
        errors.push(...compareDesktopCatalog(base[key], candidate[key], localeCode, prefix ? `${prefix}.${key}` : key));
      }
    }
    for (const key of Object.keys(candidate)) {
      if (!(key in base)) {
        errors.push(`${localeCode}:${prefix ? `${prefix}.` : ""}${key} unexpected`);
      }
    }
  }
  return errors;
}

// Keep canonical config values, brand name, and unit suffix untranslated in .mo files.
// Do not mark QComboBox items notr="true" in config.ui: Qt QUiLoader + KLocalizedTranslator
// turns notr="true" combo items into "(I18N_EMPTY_MESSAGE)" on LanguageChange.
const untranslatedConfigUi = new Set(["ktiler", " px", "binary", "columns", "horizontal"]);

export function extractConfigUiStrings() {
  const ui = readFileSync(new URL("../../kwin/contents/ui/config.ui", import.meta.url), "utf8");
  const decode = (s) => s
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"');
  return [...new Set(
    [...ui.matchAll(/<string(?:\s+notr="true")?>([\s\S]*?)<\/string>/g)]
      .filter((match) => !match[0].includes('notr="true"'))
      .map((match) => decode(match[1]))
      .filter((value) => !value.startsWith("QLabel {") && !untranslatedConfigUi.has(value)),
  )];
}

export function buildConfigUiTranslations(locale) {
  const catalog = loadDesktopCatalog(locale);
  const slugPrefix = locale.slug ? `/${locale.slug}` : "";
  const helpBase = `https://ktiler.org${slugPrefix}/help/`;
  const homeBase = `https://ktiler.org${slugPrefix}/`;
  const ui = catalog.configUi;

  return {
    ...ui,
    '<a href="https://ktiler.org/help#shortcuts">?</a>': `<a href="${helpBase}#shortcuts">?</a>`,
    '<a href="https://ktiler.org/help#layouts">?</a>': `<a href="${helpBase}#layouts">?</a>`,
    '<a href="https://ktiler.org/help#window-gap">?</a>': `<a href="${helpBase}#window-gap">?</a>`,
    '<a href="https://ktiler.org/help#spread-resize">?</a>': `<a href="${helpBase}#spread-resize">?</a>`,
    '<a href="https://ktiler.org">ktiler.org</a> · <a href="https://ktiler.org/help">Help</a> · <a href="https://github.com/jars/ktiler">GitHub: PRs &amp; Issues</a>':
      `<a href="${homeBase}">ktiler.org</a> · <a href="${helpBase}">${ui.__helpLinkLabel}</a> · <a href="https://github.com/jars/ktiler">${ui.__githubLinkLabel}</a>`,
  };
}

export function compileConfigUiMo(locale) {
  const map = buildConfigUiTranslations(locale);
  delete map.__helpLinkLabel;
  delete map.__githubLinkLabel;
  return compileMo(map, { language: locale.kdeCode });
}

export function validateDesktopCatalogs({ fresh = false } = {}) {
  const base = loadDesktopCatalog("en", { fresh });
  const errors = [];
  const uiStrings = extractConfigUiStrings();
  const baseUiMap = buildConfigUiTranslations(desktopLocales[0]);
  for (const msgid of uiStrings) {
    if (!(msgid in baseUiMap)) {
      errors.push(`en:configUi missing config.ui string: ${JSON.stringify(msgid)}`);
    }
  }
  for (const locale of translatedDesktopLocales) {
    const catalog = loadDesktopCatalog(locale, { fresh });
    errors.push(...compareDesktopCatalog(base, catalog, locale.code));
  }
  if (errors.length) {
    throw new Error(`Invalid desktop i18n catalogs:\n- ${errors.join("\n- ")}`);
  }
  return true;
}

export function buildBundledWizardI18n() {
  const bundle = {};
  for (const locale of translatedDesktopLocales) {
    const catalog = loadDesktopCatalog(locale);
    const ui = catalog.configUi;
    bundle[locale.code] = {
      slug: locale.slug,
      ...catalog.wizard,
      actions: {
        "Binary layout": ui["Binary layout"],
        "Columns layout": ui["Columns layout"],
        "Rows layout": ui["Rows layout"],
        "Focus up": ui["Focus up"],
        "Move up": ui["Move up"],
        "Focus left": ui["Focus left"],
        "Move left": ui["Move left"],
        "Focus down": ui["Focus down"],
        "Move down": ui["Move down"],
        "Focus right": ui["Focus right"],
        "Move right": ui["Move right"],
        "Rotate clockwise": ui["Rotate clockwise"],
        "Rotate counterclockwise": ui["Rotate counterclockwise"],
        "Pause / resume tiling": ui["Pause / resume tiling"],
      },
    };
  }
  return bundle;
}

export function buildBundledTrayI18n() {
  const bundle = {};
  for (const locale of translatedDesktopLocales) {
    const catalog = loadDesktopCatalog(locale);
    bundle[locale.code] = {
      kdeCode: locale.kdeCode,
      ...catalog.tray,
    };
  }
  return bundle;
}

const shQuote = (text) => `'${String(text).replaceAll("'", "'\\''")}'`;

export function buildShellI18nSnippet() {
  const en = loadDesktopCatalog("en").shell;
  const keys = Object.keys(en);
  const assignBlock = (strings, indent) =>
    keys.map((key) => `${indent}M_${key}=${shQuote(strings[key])}`).join("\n");

  const cases = translatedDesktopLocales.map((locale) => {
    const strings = loadDesktopCatalog(locale).shell;
    return `        ${locale.code})\n${assignBlock(strings, "            ")}\n            ;;`;
  }).join("\n");

  return `detect_lang() {
    raw=\${KTILER_LANG:-\${LC_ALL:-\${LC_MESSAGES:-\${LANG:-}}}}
    raw=\${raw%%.*}
    raw=\${raw%%@*}
    raw=$(printf '%s' "$raw" | tr 'A-Z_' 'a-z-')
    case "$raw" in
        zh-tw*|zh-hk*|zh-mo*|zh-hant*) printf 'en\\n' ;;
        zh-cn*|zh-sg*|zh-hans*|zh) printf 'zh-CN\\n' ;;
        pt*) printf 'pt-BR\\n' ;;
        de*) printf 'de\\n' ;;
        es*) printf 'es\\n' ;;
        fr*) printf 'fr\\n' ;;
        ja*) printf 'ja\\n' ;;
        pl*) printf 'pl\\n' ;;
        it*) printf 'it\\n' ;;
        ko*) printf 'ko\\n' ;;
        ru*) printf 'ru\\n' ;;
        sv*) printf 'sv\\n' ;;
        *) printf 'en\\n' ;;
    esac
}

init_messages() {
${assignBlock(en, "    ")}
    case "$(detect_lang)" in
${cases}
    esac
}`;
}
