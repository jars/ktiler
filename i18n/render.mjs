import { target, targets } from "../ci/distributions.mjs";
import {
  SITE_ORIGIN,
  defaultLocale,
  llmsPath,
  loadCatalog,
  locales,
  pageFile,
  pagePath,
  pageUrl,
} from "./locales.mjs";

const esc = (text) => String(text)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");

const safeJsonScript = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");

const keycap = (key) => `<kbd class="keycap"><span class="keycap-face">${esc(key)}</span></kbd>`;
const keyChord = (...keys) => `<span class="keycap-chord">${keys.map(keycap).join(" + ")}</span>`;

const formatTokens = (template, tokens) =>
  template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, name) => tokens[name] ?? `{${name}}`);

const authorSchema = {
  "@type": "Person",
  "@id": `${SITE_ORIGIN}/#jordan-arsenault`,
  name: "Jordan Arsenault",
  url: "https://jordanarseno.com",
  email: "mailto:jordan@ktiler.org",
};

function renderAlternateLinks(page) {
  const lines = locales.map(
    (entry) => `  <link rel="alternate" hreflang="${entry.code}" href="${pageUrl(entry, page)}">`,
  );
  lines.push(`  <link rel="alternate" hreflang="x-default" href="${pageUrl(defaultLocale, page)}">`);
  return lines.join("\n");
}

function renderOpenGraph(locale, page, { title, description }) {
  const canonical = pageUrl(locale, page);
  const alternates = locales
    .filter((entry) => entry.code !== locale.code)
    .map((entry) => `  <meta property="og:locale:alternate" content="${entry.ogLocale}">`)
    .join("\n");
  return [
    `  <meta property="og:type" content="website">`,
    `  <meta property="og:site_name" content="ktiler">`,
    `  <meta property="og:title" content="${esc(title)}">`,
    `  <meta property="og:description" content="${esc(description)}">`,
    `  <meta property="og:url" content="${canonical}">`,
    `  <meta property="og:image" content="${SITE_ORIGIN}/ktiler-logo-w-text.png">`,
    `  <meta property="og:locale" content="${locale.ogLocale}">`,
    alternates,
  ].join("\n");
}

function renderLangSwitcher(locale, page, catalog) {
  const items = locales.map((entry) => {
    const href = pagePath(entry, page);
    const current = entry.code === locale.code ? ' aria-current="true"' : "";
    return `        <li><a href="${href}" hreflang="${entry.code}" lang="${entry.code}"${current}>${esc(entry.nativeName)}</a></li>`;
  }).join("\n");
  return `    <details class="lang-switcher">
      <summary aria-label="${esc(catalog.meta.switcherLabel)}: ${esc(locale.nativeName)}">
        <svg class="lang-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25"/>
          <ellipse cx="8" cy="8" rx="2.8" ry="6.25"/>
          <path d="M2 8h12M3.2 4.6h9.6M3.2 11.4h9.6"/>
        </svg>
        <span>${esc(locale.nativeName)}</span>
      </summary>
      <ul class="lang-menu" aria-label="${esc(catalog.meta.switcherLabel)}">
${items}
      </ul>
    </details>`;
}

function renderHeader(locale, page, catalog) {
  const homeHref = pagePath(locale, "home");
  const installHref = page === "home" ? "#install" : `${homeHref}#install`;
  const simHref = pagePath(locale, "simulator");
  const helpHref = pagePath(locale, "help");
  const nav = catalog.nav;
  return `  <header class="site-header page-width">
    <a class="brand" href="${homeHref}" aria-label="${esc(nav.homeAriaLabel)}">
      <img src="/ktiler-logo-w-text.png" alt="ktiler" width="568" height="232">
    </a>
    <div class="header-controls">
      <nav aria-label="${esc(nav.mainLabel)}">
        <a href="${homeHref}"${page === "home" ? ' aria-current="page"' : ""}>${esc(nav.home)}</a>
        <a href="${installHref}">${esc(nav.install)}</a>
        <a href="${simHref}"${page === "simulator" ? ' aria-current="page"' : ""}>${esc(nav.simulator)}</a>
        <a href="${helpHref}"${page === "help" ? ' aria-current="page"' : ""}>${esc(nav.help)}</a>
        <a href="https://github.com/jars/ktiler">${esc(nav.github)}</a>
      </nav>
${renderLangSwitcher(locale, page, catalog)}
    </div>
  </header>`;
}

function renderFooter(locale, page, catalog) {
  const homeHref = pagePath(locale, "home");
  const simHref = pagePath(locale, "simulator");
  const helpHref = pagePath(locale, "help");
  const nav = catalog.nav;
  const year = `<span data-copyright-year>${new Date().getFullYear()}</span>`;
  const helpLink = page === "help" ? "" : `\n      <a href="${helpHref}">${esc(nav.help)}</a>`;
  const langLinks = locales.map((entry) => {
    const href = pagePath(entry, page);
    const current = entry.code === locale.code ? ' aria-current="true"' : "";
    return `      <a href="${href}" hreflang="${entry.code}" lang="${entry.code}"${current}>${esc(entry.nativeName)}</a>`;
  }).join("\n");
  return `  <footer class="site-footer page-width">
    <a class="brand" href="${homeHref}" aria-label="${esc(nav.homeAriaLabel)}">
      <img src="/ktiler-logo-w-text.png" alt="ktiler" width="568" height="232">
    </a>
    <p class="footer-credit">${formatTokens(nav.footerCreditHtml, { year })}</p>
    <nav aria-label="${esc(nav.footerLabel)}">
      <a href="${simHref}">${esc(nav.simulator)}</a>${helpLink}
      <a href="https://github.com/jars/ktiler">${esc(nav.github)}</a>
      <a href="/LICENSE.md">${esc(nav.license)}</a>
      <a href="/THIRD-PARTY.md">${esc(nav.credits)}</a>
    </nav>
    <nav class="footer-languages" aria-label="${esc(catalog.meta.footerLanguagesLabel)}">
${langLinks}
    </nav>
  </footer>`;
}

function renderBannerData(locale, page) {
  const script = `  <script type="module" src="/lang-ui.js"></script>`;
  if (locale.code !== defaultLocale.code) return script;
  const suggestions = locales
    .filter((entry) => entry.code !== defaultLocale.code)
    .map((entry) => {
      const targetCatalog = loadCatalog(entry);
      return {
        code: entry.code,
        href: pagePath(entry, page),
        message: targetCatalog.banner.message,
        action: targetCatalog.banner.action,
        dismiss: targetCatalog.banner.dismiss,
      };
    });
  return `  <script type="application/json" id="ktiler-locales">${safeJsonScript(suggestions)}</script>\n${script}`;
}

function renderRuntimeScript({ home, runtime }, page) {
  const { copy, modes, display } = runtime;
  const strings = {
    ...(page === "home" ? { copy, modes, display } : runtime),
    apps: { ...runtime.apps, browserTitle: home.heroTitle, browserTagline: home.tagline },
  };
  return `  <script type="application/json" id="ktiler-i18n">${safeJsonScript(strings)}</script>`;
}

const installerDownload = `curl -fsSL ${SITE_ORIGIN}/install.sh`;

function renderCopyButton(label) {
  return `<button class="install-terminal-copy" type="button" disabled>
                <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">
                  <rect x="5.5" y="5.5" width="8" height="8" rx="1"/>
                  <path d="M3 10.5a.5.5 0 0 1-.5-.5V3a.5.5 0 0 1 .5-.5h7a.5.5 0 0 1 .5.5"/>
                </svg>
                ${esc(label)}
              </button>`;
}

// Flat symbols from the supplied mlab and VirusTotal logos, without wordmarks.
const scanMarks = {
  mlab: `<path transform="translate(17.6 10) scale(.8)" d="M128 37 153 62 127 88 118 79 108 89 183 163 128 218 104 194 130 168 138 176 148 166 74 91Z
                    M37 128 63 103 88 128 63 153Z M74 165 101 138 119 157 92 183Z
                    M139 99 164 73 183 92 157 118Z M169 128 194 103 219 128 194 153Z"/>`,
  VirusTotal: `<path transform="translate(57 49) scale(1.06)" fill-rule="evenodd" d="M2 5H117V109H2L54 57Z M30 17 70 57 30 97H105V17Z"/>`,
};

function renderScanLink(h, provider, url) {
  const label = formatTokens(h.scanLabel, { provider });
  const description = formatTokens(h.scanReport, { provider });
  return `<a class="install-scan" href="${esc(url)}" aria-label="${esc(description)}" title="${esc(description)}">
                <svg width="22" height="22" viewBox="0 0 240 240" fill="currentColor" aria-hidden="true">
                  <path d="M120 15 22 50v54c0 56 41 96 98 121 57-25 98-65 98-121V50Z" fill="none" stroke="currentColor" stroke-width="15" stroke-linejoin="round"/>
                  ${scanMarks[provider]}
                </svg>
                ${esc(label)}
              </a>`;
}

function renderVerification(h) {
  return `
        <details class="system-check install-verification">
          <summary>${esc(h.verifyInstaller)}</summary>
          <div class="install-command">
            <pre><code>${installerDownload} | sha256sum</code></pre>
            ${renderCopyButton(h.copyCheck)}
          </div>
          <span class="install-terminal-status" role="status"></span>
          <p>${esc(h.verifySteps)}</p>
        </details>`;
}

export function renderHomeHtml(locale, release) {
  const catalog = loadCatalog(locale);
  const h = catalog.home;
  const canonical = pageUrl(locale, "home");
  const helpGuideId = `${pageUrl(locale, "help")}#guide`;
  const simHref = pagePath(locale, "simulator");

  const graph = [];
  if (locale.code === defaultLocale.code) {
    graph.push({
      "@type": "WebSite",
      "@id": `${SITE_ORIGIN}/#website`,
      url: `${SITE_ORIGIN}/`,
      name: "ktiler",
      inLanguage: defaultLocale.code,
      availableLanguage: locales.map((entry) => entry.code),
    });
  }
  graph.push(
    {
      "@type": "WebPage",
      "@id": `${canonical}#webpage`,
      url: canonical,
      name: h.title,
      inLanguage: locale.code,
      isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
      mainEntity: { "@id": `${SITE_ORIGIN}/#ktiler` },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_ORIGIN}/#ktiler`,
      url: canonical,
      name: "ktiler",
      description: h.schemaAppDescription,
      inLanguage: locale.code,
      author: authorSchema,
      applicationCategory: "DesktopEnhancementApplication",
      operatingSystem: "Linux",
      softwareRequirements: h.schemaRequirements,
      installUrl: `${canonical}#install`,
      license: `${SITE_ORIGIN}/LICENSE.md`,
      softwareHelp: { "@id": helpGuideId },
      offers: { "@type": "Offer", price: 0, url: `${canonical}#install` },
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${SITE_ORIGIN}/#source`,
      name: h.schemaSourceName,
      codeRepository: "https://github.com/jars/ktiler",
      targetProduct: { "@id": `${SITE_ORIGIN}/#ktiler` },
    },
  );
  const schema = { "@context": "https://schema.org", "@graph": graph };
  const monitorsBody = formatTokens(h.monitorsBodyHtml, { chord: keyChord("Alt", "Shift") });
  const fileSteps = h.fileStepsHtml.map((step) => `            <li>${step}</li>`).join("\n");
  const banner = renderBannerData(locale, "home");

  return `<!doctype html>
<html lang="${locale.code}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${esc(h.description)}">
  <title>${esc(h.title)}</title>
  <link rel="canonical" href="${canonical}">
${renderAlternateLinks("home")}
  <link rel="describedby" href="${llmsPath(locale)}">
${renderOpenGraph(locale, "home", { title: h.title, description: h.description })}
  <link rel="icon" href="/ktiler-icon.png">
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/keycaps.css">
  <link rel="stylesheet" href="/display.css">
  <link rel="stylesheet" href="/window-apps.css">
  <script src="/themes/loader.js"></script>
  <script type="application/ld+json">
${JSON.stringify(schema, null, 2)}
  </script>
${renderRuntimeScript(catalog, "home")}
${banner ? `${banner}\n` : ""}  <script type="module" src="/showcase.js"></script>
  <script type="module" src="/install-terminal.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">${esc(catalog.nav.skipToContent)}</a>
${renderHeader(locale, "home", catalog)}

  <main id="main">
    <section class="hero page-width" aria-labelledby="hero-title">
      <div class="hero-copy">
        <h1 id="hero-title">${esc(h.heroTitle)}</h1>
        <p class="tagline">${esc(h.tagline)}</p>
        <p class="lede">${h.ledeHtml}</p>
        <div class="actions">
          <a class="button" href="#install">${h.installCtaHtml}</a>
          <a class="text-action" href="${simHref}">${esc(h.tryBrowser)}</a>
        </div>
        <p class="compatibility">${esc(h.compatibility)}</p>
      </div>

      <div id="showcase" class="tiling-workspace tiling-dots hero-displays" aria-hidden="true">
        <div class="tiling-displays"></div>
        <div class="tiling-tip showcase-keypress" hidden>
          <div class="tiling-tip-keys"></div>
        </div>
      </div>
    </section>

    <section class="install-section" id="install" aria-labelledby="install-title">
      <div class="install-primary page-width">
        <h2 id="install-title">${esc(catalog.nav.install).replace("/", "/<wbr>")}</h2>
        <p>${esc(h.installBody)}</p>
        <div class="install-terminal">
          <div class="install-terminal-bar">
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m2 4 4 4-4 4m7 0h5"/>
            </svg>
            <span>${esc(h.terminalBarTitle)}</span>
            <svg class="install-terminal-controls" viewBox="0 0 52 12" width="52" height="12" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m2 4 4 4 4-4m12 4 4-4 4 4m12-5 6 6m0-6-6 6"/>
            </svg>
          </div>
          <div class="install-terminal-pane">
            <div class="install-terminal-line">
              <span class="install-terminal-prompt" aria-hidden="true">❯</span>
              <pre><code>${installerDownload} <span class="install-terminal-pipe">| sh</span></code><span class="install-terminal-cursor" aria-hidden="true"></span></pre>
            </div>
            ${renderCopyButton(h.copyCommand)}${release ? `
            <div class="install-checksum">
              <span>SHA-256</span>
              <code>${esc(release.digest)}</code>
            </div>` : ""}
          </div>
        </div>
        <div class="install-terminal-footer">
          <a href="/install.sh">${esc(h.downloadInstaller)}</a>${release ? `
          <a href="${esc(release.url)}">GitHub · ${esc(release.tag)}</a>
          <span class="install-scans">
            ${renderScanLink(h, "mlab", release.report)}
            ${renderScanLink(h, "VirusTotal", release.virusTotalReport)}
          </span>` : ""}
          <span class="install-terminal-status" role="status"></span>
          <noscript>${esc(h.noscriptCopy)}</noscript>
        </div>${release ? renderVerification(h) : ""}
        <details class="system-check install-file">
          <summary>${esc(h.fileHeading)}</summary>
          <p>${h.fileP1Html}</p>
          <p class="install-file-note">${h.fileNoteHtml}</p>
          <ol class="install-steps">
${fileSteps}
          </ol>
        </details>
      </div>
    </section>

    <section class="feature page-width" aria-labelledby="layouts-title">
      <div>
        <h2 id="layouts-title">${esc(h.layoutsTitle)}</h2>
        <p>${esc(h.layoutsBody)}</p>
      </div>
      <div class="layouts">
        <figure>
          <svg class="layout-splits" viewBox="0 0 144 100" width="144" height="100" aria-hidden="true">
            <rect x="1" y="1" width="142" height="98" rx="3"/>
            <path class="split-1" d="M72 1v98"/>
            <path class="split-2" d="M1 50h71"/>
            <g class="inner-splits">
              <path class="split-3" d="M36 50v49"/>
              <path class="split-4" d="M36 74h36"/>
              <path class="split-5" d="M54 50v24"/>
              <path class="split-6" d="M36 62h18"/>
            </g>
            <rect class="tile-active" x="6" y="55" width="61" height="39"/>
          </svg>
          <figcaption>${esc(h.layoutSplits)}</figcaption>
        </figure>
        <figure>
          <svg class="layout-columns" viewBox="0 0 144 100" width="144" height="100" aria-hidden="true">
            <rect x="1" y="1" width="142" height="98" rx="3"/>
            <path class="first-divider" d="M48 1v98"/>
            <path class="second-divider" d="M96 1v98"/>
            <rect class="tile-active" x="53" y="6" width="38" height="88"/>
          </svg>
          <figcaption>${esc(h.layoutColumns)}</figcaption>
        </figure>
        <figure>
          <svg class="layout-rows" viewBox="0 0 144 100" width="144" height="100" aria-hidden="true">
            <rect x="1" y="1" width="142" height="98" rx="3"/>
            <path class="first-divider" d="M1 66h142"/>
            <path class="second-divider" d="M1 34h142"/>
            <rect class="tile-active" x="6" y="71" width="132" height="23"/>
          </svg>
          <figcaption>${esc(h.layoutRows)}</figcaption>
        </figure>
      </div>
    </section>

    <section class="feature page-width" aria-labelledby="monitors-title">
      <div>
        <h2 id="monitors-title">${esc(h.monitorsTitle)}</h2>
        <p>${monitorsBody}</p>
        <ul class="direction-keys" aria-label="${esc(h.directionKeysLabel)}">
          <li>${keycap("W")} ${esc(h.dirUp)}</li>
          <li>${keycap("A")} ${esc(h.dirLeft)}</li>
          <li>${keycap("S")} ${esc(h.dirDown)}</li>
          <li>${keycap("D")} ${esc(h.dirRight)}</li>
        </ul>
        <p><a href="${simHref}">${esc(h.tryMovingSimulator)}</a></p>
      </div>
      <figure class="monitor-move">
        <svg viewBox="0 0 480 144" width="480" height="144" aria-hidden="true">
          <rect x="1" y="1" width="187" height="118" rx="3"/>
          <rect x="292" y="1" width="187" height="118" rx="3"/>
          <path d="M94 119v21m-24 0h48m268-21v21m-24 0h48M94 1v118M386 1v118"/>
          <g class="move-trail">
            <path class="tile-ghost" d="M105 12h72v96h-72z"/>
            <path class="move-arrow" d="M204 60h72m-12-10 12 10-12 10"/>
          </g>
          <path class="tile-active" d="M302 11h74v98h-74z"/>
        </svg>
        <figcaption><span>${esc(h.display1)}</span><span>${esc(h.display2)}</span></figcaption>
      </figure>
    </section>
  </main>

${renderFooter(locale, "home", catalog)}
</body>
</html>
`;
}

function renderChecks(labels) {
  const workflow = "https://github.com/jars/ktiler/actions/workflows/compatibility.yml";
  const { notes } = labels;
  const byFamily = {
    debian: notes.selectPlasma, opensuse: notes.selectPlasma,
    fedora: notes.fedora, kinoite: notes.fedora,
    arch: notes.rolling, tumbleweed: notes.rolling,
    neon: notes.neon, ubuntu: notes.ubuntu,
  };
  const cards = targets.map((row) => {
    const { name } = target(row);
    const note = name === "Ubuntu 26.04" ? notes.kubuntu : byFamily[row.family];
    const id = `note-${row.family}-${row.version.replace(".", "-")}`;
    const info = note ? `
                <button type="button" popovertarget="${id}" aria-label="${esc(formatTokens(labels.info, { name }))}">
                  <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="9" cy="9" r="7.5"/><path d="M9 8v5M9 5v1.5"/>
                  </svg>
                </button>
                <div id="${id}" popover>${esc(note)}</div>` : "";
    return `          <div data-distribution="${esc(name)}">
            <div class="check-heading">
              <div class="distribution-name">
                <h4><a href="${workflow}">${esc(name)}</a></h4>${info}
              </div>
              <span data-check="overall">—</span>
            </div>
            <p data-versions>${esc(labels.loading)}</p>
            <dl>
              <dt>KWin</dt><dd data-check="kwin">—</dd>
              <dt>install.sh</dt><dd data-check="terminal">—</dd>
              <dt>.kwinscript</dt><dd data-check="direct">—</dd>
            </dl>
          </div>`;
  }).join("\n");

  return `      <div id="compatibility-checks" data-loading="${esc(labels.loading)}"
        data-passed="${esc(labels.passed)}" data-failed="${esc(labels.failed)}" data-unavailable="${esc(labels.unavailable)}">
        <div class="check-heading">
          <h3>${esc(labels.heading)}</h3>
          <p><a data-run href="${workflow}">GitHub Actions</a> · <span role="status">${esc(labels.unavailable)}</span></p>
        </div>
        <p>${esc(labels.scope)}</p>
        <div class="compatibility-jobs">
${cards}
        </div>
      </div>`;
}

export function renderHelpHtml(locale) {
  const catalog = loadCatalog(locale);
  const help = catalog.help;
  const canonical = pageUrl(locale, "help");
  const installHref = `${pagePath(locale, "home")}#install`;
  const simulatorHref = pagePath(locale, "simulator");

  const schema = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    "@id": `${canonical}#guide`,
    url: canonical,
    headline: help.schemaHeadline,
    description: help.schemaDescription,
    inLanguage: locale.code,
    isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
    mainEntityOfPage: canonical,
    about: { "@id": `${SITE_ORIGIN}/#ktiler` },
    author: authorSchema,
  };

  const altF3 = keyChord("Alt", "F3");
  const altShiftK = keyChord("Alt", "Shift", "K");
  const shortcutNotes = help.shortcuts.notesHtml
    .map((p) => `      <p>${formatTokens(p, { altF3 })}</p>`)
    .join("\n");
  const layoutParagraphs = help.layouts.paragraphsHtml.map((p) => `      <p>${p}</p>`).join("\n");
  const gapParagraphs = help.windowGap.paragraphsHtml.map((p) => `      <p>${p}</p>`).join("\n");
  const spreadParagraphs = help.spreadResize.paragraphsHtml.map((p) => `      <p>${p}</p>`).join("\n");
  const pauseParagraphs = help.pause.paragraphsHtml
    .map((p) => `      <p>${formatTokens(p, { altShiftK, altF3 })}</p>`)
    .join("\n");
  const banner = renderBannerData(locale, "help");
  const dirSuffix = esc(help.shortcuts.directionKeySuffix);

  return `<!doctype html>
<html lang="${locale.code}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${esc(help.description)}">
  <title>${esc(help.title)}</title>
  <link rel="canonical" href="${canonical}">
${renderAlternateLinks("help")}
  <link rel="describedby" href="${llmsPath(locale)}">
${renderOpenGraph(locale, "help", { title: help.title, description: help.description })}
  <link rel="icon" href="/ktiler-icon.png">
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/keycaps.css">
  <script src="/themes/loader.js"></script>
  <script type="application/ld+json">
${JSON.stringify(schema, null, 2)}
  </script>
${banner ? `${banner}\n` : ""}</head>
<body>
  <a class="skip-link" href="#main">${esc(catalog.nav.skipToContent)}</a>
${renderHeader(locale, "help", catalog)}

  <script type="module" src="/compatibility.js"></script>
  <main class="help page-width" id="main">
    <h1>${esc(help.h1)}</h1>
    <nav aria-label="${esc(help.onThisPageLabel)}">
      <a href="#compatibility">${esc(help.toc.compatibility)}</a>
      <a href="#shortcuts">${esc(help.toc.shortcuts)}</a>
      <a href="#layouts">${esc(help.toc.layouts)}</a>
      <a href="#window-gap">${esc(help.toc.gaps)}</a>
      <a href="#spread-resize">${esc(help.toc.spreadResize)}</a>
      <a href="#pause">${esc(help.toc.pause)}</a>
    </nav>

    <section id="compatibility" aria-labelledby="compatibility-title">
      <h2 id="compatibility-title">${esc(help.compatibility.title)}</h2>
      <p>${help.compatibility.leadHtml}</p>
      <details class="system-check">
        <summary>${esc(help.compatibility.checkSummary)}</summary>
        <p>${help.compatibility.checkGuiHtml}</p>
        <p>${help.compatibility.checkCliHtml}</p>
        <pre class="install-command"><code>plasmashell --version
echo "$XDG_SESSION_TYPE"</code></pre>
      </details>
${renderChecks(help.compatibility.checks)}
      <p>${formatTokens(help.compatibility.nextLinksHtml, { installHref, simulatorHref })}</p>
    </section>

    <section id="shortcuts" aria-labelledby="shortcuts-title">
      <h2 id="shortcuts-title">${esc(help.shortcuts.title)}</h2>
      <div class="shortcut-directions">
        <p>${esc(help.shortcuts.directionsText)}</p>
        <div class="wasd-keys" role="img" aria-label="${esc(help.shortcuts.wasdAriaLabel)}">
          <kbd class="keycap" data-direction="up"><span class="keycap-face">W</span></kbd>
          <kbd class="keycap" data-direction="left"><span class="keycap-face">A</span></kbd>
          <kbd class="keycap" data-direction="down"><span class="keycap-face">S</span></kbd>
          <kbd class="keycap" data-direction="right"><span class="keycap-face">D</span></kbd>
        </div>
      </div>
      <dl class="shortcut-reference">
        <dt>${esc(help.shortcuts.rows.focus)}</dt>
        <dd><span class="keycap-chord">${keycap("Alt")} + ${dirSuffix}</span></dd>
        <dt>${esc(help.shortcuts.rows.swap)}</dt>
        <dd><span class="keycap-chord">${keycap("Alt")} + ${keycap("Shift")} + ${dirSuffix}</span></dd>
        <dt>${esc(help.shortcuts.rows.binary)}</dt>
        <dd>${keyChord("Alt", "Shift", "1")}</dd>
        <dt>${esc(help.shortcuts.rows.columns)}</dt>
        <dd>${keyChord("Alt", "Shift", "2")}</dd>
        <dt>${esc(help.shortcuts.rows.rows)}</dt>
        <dd>${keyChord("Alt", "Shift", "3")}</dd>
        <dt>${esc(help.shortcuts.rows.rotateRight)}</dt>
        <dd>${keyChord("Alt", "Shift", "R")}</dd>
        <dt>${esc(help.shortcuts.rows.rotateLeft)}</dt>
        <dd>${keyChord("Alt", "Shift", "E")}</dd>
        <dt>${esc(help.shortcuts.rows.pause)}</dt>
        <dd>${altShiftK}</dd>
      </dl>
${shortcutNotes}
    </section>

    <section id="layouts" aria-labelledby="layouts-title">
      <h2 id="layouts-title">${esc(help.layouts.title)}</h2>
${layoutParagraphs}
    </section>

    <section id="window-gap" aria-labelledby="window-gap-title">
      <h2 id="window-gap-title">${esc(help.windowGap.title)}</h2>
${gapParagraphs}
    </section>

    <section id="spread-resize" aria-labelledby="spread-resize-title">
      <h2 id="spread-resize-title">${esc(help.spreadResize.title)}</h2>
${spreadParagraphs}
    </section>

    <section id="pause" aria-labelledby="pause-title">
      <h2 id="pause-title">${help.pause.titleHtml}</h2>
${pauseParagraphs}
    </section>
  </main>

${renderFooter(locale, "help", catalog)}
</body>
</html>
`;
}

export function renderSimulatorHtml(locale) {
  const catalog = loadCatalog(locale);
  const sim = catalog.simulator;
  const canonical = pageUrl(locale, "simulator");

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${canonical}#webpage`,
        url: canonical,
        name: sim.title,
        inLanguage: locale.code,
        isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
        mainEntity: { "@id": `${canonical}#demo` },
      },
      {
        "@type": "WebApplication",
        "@id": `${canonical}#demo`,
        url: canonical,
        name: sim.schemaName,
        description: sim.schemaDescription,
        inLanguage: locale.code,
        about: { "@id": `${SITE_ORIGIN}/#ktiler` },
      },
    ],
  };
  const banner = renderBannerData(locale, "simulator");

  return `<!doctype html>
<html lang="${locale.code}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${esc(sim.description)}">
  <title>${esc(sim.title)}</title>
  <link rel="canonical" href="${canonical}">
${renderAlternateLinks("simulator")}
  <link rel="describedby" href="${llmsPath(locale)}">
${renderOpenGraph(locale, "simulator", { title: sim.title, description: sim.description })}
  <link rel="icon" href="/ktiler-icon.png">
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/style.css">
  <link rel="stylesheet" href="/keycaps.css">
  <link rel="stylesheet" href="/display.css">
  <link rel="stylesheet" href="/window-apps.css">
  <script src="/themes/loader.js"></script>
  <script type="application/ld+json">
${JSON.stringify(schema, null, 2)}
  </script>
${renderRuntimeScript(catalog, "simulator")}
${banner ? `${banner}\n` : ""}  <script type="module" src="/app.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">${esc(catalog.nav.skipToContent)}</a>
${renderHeader(locale, "simulator", catalog)}

  <main class="simulator page-width" id="main">
    <div class="workspace-heading">
      <h1 id="workspace-title">${esc(sim.h1)}</h1>
      <p>${esc(sim.intro)}</p>
      <p id="workspace-hint">${sim.hintHtml}</p>
    </div>
    <div class="simulator-stage tiling-dots">
      <section class="workspace-pane" aria-labelledby="workspace-title">
        <div id="workspace" class="tiling-workspace" role="group" aria-label="${esc(sim.workspaceLabel)}" aria-describedby="workspace-hint">
          <div id="displays" class="tiling-displays"></div>
          <div class="move-tutorial" aria-live="polite" aria-atomic="true">
            <div id="move-tip" class="tiling-tip move-tip" hidden>
              <div class="move-tip-heading">
                <strong>${esc(sim.tryIt)}</strong>
                <div class="tiling-tip-keys"></div>
              </div>
              <div class="move-tip-message"></div>
            </div>
          </div>
        </div>
        <div id="status" role="status"></div>
      </section>
      <aside class="shortcuts" aria-labelledby="shortcuts-title">
        <h2 id="shortcuts-title">${esc(sim.shortcutsTitle)}</h2>
        <p>${esc(sim.shortcutsHint)}</p>
        <div id="shortcut-list"></div>
      </aside>
    </div>
  </main>
</body>
</html>
`;
}

export function renderLlmsTxt(locale) {
  const catalog = loadCatalog(locale);
  const t = catalog.llms;
  const home = pageUrl(locale, "home");
  const help = pageUrl(locale, "help");
  const sim = pageUrl(locale, "simulator");
  const languageLines = locales
    .filter((entry) => entry.code !== locale.code)
    .map((entry) => `- [${entry.nativeName} (${entry.code})](${SITE_ORIGIN}${llmsPath(entry)}): ${pageUrl(entry, "home")}`)
    .join("\n");

  return `# ktiler

> ${t.summary}

${t.intro}

## ${t.getStartedHeading}

- [${t.installTitle}](${home}#install): ${t.installDesc}
- [${t.compatTitle}](${help}#compatibility): ${t.compatDesc}
- [${t.helpTitle}](${help}): ${t.helpDesc}
- [${t.simulatorTitle}](${sim}): ${t.simulatorDesc}

## ${t.sourceHeading}

- [${t.sourceTitle}](https://github.com/jars/ktiler): ${t.sourceDesc}
- [${t.issuesTitle}](https://github.com/jars/ktiler/issues): ${t.issuesDesc}
- [${t.contactTitle}](mailto:jordan@ktiler.org): ${t.contactDesc}
- [${t.licenseTitle}](${SITE_ORIGIN}/LICENSE.md): ${t.licenseDesc}

## ${t.languagesHeading}

${languageLines}
`;
}

export function renderSitemapXml() {
  const pages = ["home", "simulator", "help"];
  const urls = [];
  for (const page of pages) {
    const alternates = locales.map(
      (entry) => `    <xhtml:link rel="alternate" hreflang="${entry.code}" href="${pageUrl(entry, page)}"/>`,
    );
    alternates.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(defaultLocale, page)}"/>`);
    for (const locale of locales) {
      urls.push([
        `  <url>`,
        `    <loc>${pageUrl(locale, page)}</loc>`,
        ...alternates,
        `  </url>`,
      ].join("\n"));
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

export function createGeneratedSiteFiles() {
  const entries = new Map();
  for (const locale of locales) {
    entries.set(`/${pageFile(locale, "home")}`, {
      render: (release) => renderHomeHtml(locale, release),
      mime: "text/html; charset=utf-8",
    });
    entries.set(`/${pageFile(locale, "simulator")}`, {
      render: () => renderSimulatorHtml(locale),
      mime: "text/html; charset=utf-8",
    });
    entries.set(`/${pageFile(locale, "help")}`, {
      render: () => renderHelpHtml(locale),
      mime: "text/html; charset=utf-8",
    });
    entries.set(llmsPath(locale), {
      render: () => renderLlmsTxt(locale),
      mime: "text/plain; charset=utf-8",
    });
  }
  entries.set("/sitemap.xml", {
    render: () => renderSitemapXml(),
    mime: "application/xml; charset=utf-8",
  });
  return entries;
}
