# Agent Guidelines for ktiler

## Internationalization (i18n) Is Required for All User-Facing Changes

`ktiler` is a multilingual project across **both** the `ktiler.org` website and the KDE Plasma desktop experience (currently supporting `en`, `de`, `es`, `pt-BR`, `fr`, `zh-CN`, `ja`, `pl`, `it`, `ko`, `ru`, and `sv`).

Whenever you add, change, or remove **any user-facing text** — on the website, browser simulator, terminal installer, interactive CLI wizard, system tray, KWin metadata, desktop launcher, or KDE configuration dialog — you **must** keep all supported locales in sync in the same change.

---

## Where Translations Live

### 1. Website & Browser Simulator (`ktiler.org`)
- **Locale registry & validator:** `i18n/locales.mjs`
- **Catalogs:** `i18n/<slug>.json` (`en.json`, `de.json`, `es.json`, `pt-br.json`, `fr.json`, `zh-cn.json`, `ja.json`, `pl.json`, `it.json`, `ko.json`, `ru.json`, `sv.json`)
- **Static HTML / SEO / AI renderer:** `i18n/render.mjs` (generates all localized `/`, `/simulator/`, `/help/`, `sitemap.xml`, and per-locale `llms.txt` files into `dist/site/` and serves them in `server.mjs`)
- **Client runtime strings:** `i18n-runtime.js` (reads embedded `<script type="application/json" id="ktiler-i18n">` with English defaults so Node tests and gallery capture stay self-contained)
- **Language switcher & banner:** `lang-ui.js` (never add automatic `Accept-Language` or GeoIP redirects; keep `/` crawlable and use the non-intrusive suggestion banner + `<details class="lang-switcher">` links)
- **SEO & AI requirements:**
  - Keep English at `/` (`x-default`) and non-English locales in lowercase BCP 47 subdirectories (`/de/`, `/pt-br/`, `/zh-cn/`, etc.).
  - Every page must have a self-referencing `<link rel="canonical">`, complete reciprocal `<link rel="alternate" hreflang="...">` tags + `x-default`, localized Open Graph `og:locale` metadata, `<link rel="describedby" href="/<slug>/llms.txt">`, and localized JSON-LD keeping `https://ktiler.org/#ktiler` as the unified canonical `SoftwareApplication` `@id`.

### 2. Terminal Installer, CLI Wizard & System Tray
- **Desktop locale registry & validator:** `i18n/desktop/locales.mjs`
- **Desktop catalogs:** `i18n/desktop/<slug>.json` (`shell`, `wizard`, `tray`, and `configUi` sections)
- **Single-URL installer:** `scripts/install-kwin.sh`, `scripts/installer-setup.py`, and `scripts/kwin-tray.py` are bundled into one `dist/install.sh` by `scripts/build-kwin.mjs`.
  - Keep the single `curl -fsSL https://ktiler.org/install.sh | sh` entry point.
  - Detect language via `KTILER_LANG` → `LC_ALL` → `LC_MESSAGES` → `LANG` (falling back to `en`).
  - Interactive prompts must accept **both** English keys (`y`/`n`/`s`/`u`/`e`) and native keys (e.g. `j`/`ja`, `s`/`sí`, `o`/`oui`, `t`/`tak`, `д`/`да`).
  - Use `display_width()` / `pad_right()` in `scripts/installer-setup.py` so CJK wide characters align cleanly in terminal tables.
  - Localize `Name[...]` in `org.ktiler.Tray.desktop` and all tray StatusNotifierItem tooltip descriptions.

### 3. KDE Configure Dialog (`config.ui`) & Desktop Metadata
- **Configure dialog UI:** `kwin/contents/ui/config.ui`
  - Translated natively via KDE's `X-KWin-Config-TranslationDomain` (`kwin_script_ktiler`) using `.mo` files compiled by `i18n/mo.mjs` from `i18n/desktop/<slug>.json`'s `configUi` section.
  - `.mo` files are packaged in `contents/locale/<kdeCode>/LC_MESSAGES/kwin_script_ktiler.mo` and installed into `$XDG_DATA_HOME/locale/...` by both `scripts/install-kwin.sh` and `scripts/install-kwin.mjs`.
  - **Important Qt/KI18n gotcha:** Do **not** add `notr="true"` to `<QComboBox><item>` elements in `config.ui` — Qt's `QUiLoader` + `KLocalizedTranslator` overwrites `notr="true"` combo items with `"(I18N_EMPTY_MESSAGE)"` on `QEvent::LanguageChange`. Instead, list intentionally untranslated canonical strings (`binary`, `columns`, `horizontal`, `ktiler`, ` px`) in `untranslatedConfigUi` in `i18n/desktop/locales.mjs`.
- **KWin plugin metadata:** `kwin/metadata.json` (`Description[...]` using KDE underscore locale codes such as `pt_BR`, `zh_CN`)
- **Application Launcher entry:** `kwin/contents/ui/org.ktiler.Settings.desktop` (`Name[...]`, `Comment[...]`, and semicolon-terminated `Keywords[...]`)

---

## Translation & Formatting Standards

- **Use official KDE Plasma UI labels** for every target language (e.g., *Systemeinstellungen*, *Preferencias del sistema*, *Configuration du système*, *Systeminställningar*, *系统设置*, *システム設定*, *시스템 설정*, *Параметры системы*).
- **Preserve placeholders identically:** `{placeholder}` and `%s` tokens must match `en.json` across every locale (enforced by `validateCatalogs()` and `validateDesktopCatalogs()`).
- **Do not translate identifiers or commands:** Keep `ktiler`, `KDE Plasma`, `KWin`, `Wayland`, distribution names, shell commands, and KConfig canonical keys untouched.
- **Check CSS wrapping & typography:** Test long compound words (`de`, `pl`, `ru`, `sv`) and CJK line widths (`zh-CN`, `ja`, `ko`) on desktop and narrow viewports.
- **Keep `README.md` language links updated** whenever a new locale is added.

---

## Required Verification Before Finishing

Run the relevant checks after any change that touches user-facing text, templates, `config.ui`, metadata, or build scripts:

1. `npm test` — validates all website & desktop catalogs, reciprocal `hreflang`, JSON-LD, `sitemap.xml`, `llms.txt`, `.mo` binaries, and deploy checks.
2. `npm run test:branding` — validates real `kpackagetool6` install/upgrade and native Qt6/KDE `KLocalizedTranslator` `.mo` loading on `config.ui`.
3. `npm run test:installer` — validates `install.sh` syntax, PTY interactive CLI wizard (including localized runs), localized tray tooltips/autostart, and `.mo` installation.
4. `bun run deploy release --dry-run` — checks a local build and the installer’s pinned package SHA-256.
5. `bun run deploy website --dry-run` — checks the public site manifest, redirects and localized verification instructions with offline example data.
