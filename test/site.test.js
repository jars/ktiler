import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import test from "node:test";
import {
  getChineseNewYearDate,
  getChineseZodiac,
  getEasterDate,
  getPersianNewYearDate,
  locales,
  parseDevCliArgs,
  resolveThemeForDate,
  siteThemes,
  validateCatalogs,
} from "../site-files.mjs";
import { loadCatalog, llmsPath, pagePath, pageUrl } from "../i18n/locales.mjs";
import { formatEngineStatus } from "../i18n-runtime.js";
import { fixture } from "./release-fixture.mjs";
import { matchSuggestedLocale, setupCopyrightYear } from "../lang-ui.js";

async function startPreview(t, { args = [], offline = false } = {}) {
  const preload = new URL("./preview-release.mjs", import.meta.url).href;
  const entry = new URL("../server.mjs", import.meta.url).pathname;
  const server = spawn(process.execPath, ["--import", preload, entry, ...args], {
    env: { ...process.env, HOST: "127.0.0.1", PORT: "0", TEST_OFFLINE: offline ? "1" : "0" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(async () => {
    if (server.exitCode !== null || server.signalCode !== null) return;
    const exited = once(server, "exit");
    server.kill();
    await exited;
  });

  const stdout = createInterface({ input: server.stdout });
  const [message] = await Promise.race([
    once(stdout, "line", { signal: AbortSignal.timeout(5000) }),
    once(server, "exit").then(() => assert.fail("Preview server exited before listening")),
  ]);
  const origin = message.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  assert.ok(origin, message);

  return { origin, message };
}

test("dev uses the latest verified release for all languages and both downloads", async (t) => {
  const { origin, message } = await startPreview(t);
  const { release } = fixture();
  assert.ok(message.includes(release.tag));
  for (const locale of locales) {
    const home = await (await fetch(origin + pagePath(locale, "home"))).text();
    assert.ok(home.includes(`<code>${release.digest}</code>`), locale.code);
    assert.ok(home.includes(release.report) && home.includes(release.url), locale.code);
    assert.ok(home.includes(`href="https://www.virustotal.com/gui/file/${release.digest}/detection"`), locale.code);
    const { nav, home: strings } = loadCatalog(locale);
    const installTitle = home.match(/<h2 id="install-title">(.*?)<\/h2>/)?.[1];
    assert.equal(installTitle?.replace("<wbr>", ""), nav.install, locale.code);
    assert.ok(home.includes("<p>" + strings.installBody + "</p>"), locale.code);
    const { fileHeading, fileP1Html, fileNoteHtml, fileStepsHtml, scanReport } = strings;
    const file = home.match(/<details class="system-check install-file">([\s\S]*?)<\/details>/)?.[1];
    assert.ok(file, locale.code);
    assert.ok(file.includes("<summary>" + fileHeading + "</summary>"), locale.code);
    assert.ok(file.includes(fileP1Html) && file.includes(fileNoteHtml), locale.code);
    for (const step of fileStepsHtml) assert.ok(file.includes("<li>" + step + "</li>"), locale.code);
    assert.match(file, /href="\/ktiler\.kwinscript" download/);
    assert.doesNotMatch(home.replace(file, ""), /href="\/ktiler\.kwinscript"/);
    const scans = home.match(/<span class="install-scans">([\s\S]*?)<\/span>/)?.[1];
    assert.equal(scans.match(/<svg [^>]*aria-hidden="true"/g)?.length, 2, locale.code);
    for (const provider of ["mlab", "VirusTotal"]) {
      const label = scanReport.replace("{provider}", provider);
      assert.ok(scans.includes(`aria-label="${label}"`), locale.code);
    }
    assert.ok(home.includes("curl -fsSL https://ktiler.org/install.sh | sha256sum"), locale.code);
  }
  for (const [path, target] of [["/install.sh", release.installer], ["/ktiler.kwinscript", release.direct]]) {
    const response = await fetch(origin + path, { redirect: "manual" });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), target);
  }
});

test("dev falls back to a local preview when release verification is unavailable", async (t) => {
  const { origin, message } = await startPreview(t, { offline: true });
  assert.match(message, /local downloads/);
  const home = await (await fetch(origin)).text();
  assert.doesNotMatch(home, /install-verification|install-checksum|mlab\.sh|virustotal\.com/);
  assert.match(home, /<details class="system-check install-file">[\s\S]*?href="\/ktiler\.kwinscript" download/);
  const response = await fetch(origin + "/install.sh", { redirect: "manual" });
  assert.ok([200, 404].includes(response.status)); // Local downloads require a build.
  assert.equal(response.headers.get("location"), null);
});

test("the website serves a scripted preview, simulator, and Help with shared navigation", async (t) => {
  const { origin } = await startPreview(t);
  const get = (path, options) => fetch(`${origin}${path}`, options);
  assert.equal((await get("/keycaps")).status, 404);
  const keycaps = await get("/keycaps.css");
  assert.equal(keycaps.status, 200);
  assert.match(keycaps.headers.get("content-type"), /^text\/css/);
  assert.match(await keycaps.text(), /Copyright \(c\) 2013 Peiwen Lu[\s\S]*Permission is hereby granted/);
  const home = await (await get("/")).text();
  assert.match(home, /<h1 id="hero-title">Make room for what’s next\.<\/h1>\s*<p class="tagline">Window tiling for KDE Plasma<\/p>/);
  assert.match(home, /href="\/simulator\/"/);
  const sections = [...home.matchAll(/<section [^>]*?(?:aria-labelledby|id)="([^"]+)"/g)];
  assert.deepEqual(sections.map((match) => match[1]), ["hero-title", "install", "layouts-title", "monitors-title"]);
  const install = home.match(/<section class="install-section" id="install"[\s\S]*?<\/section>/)?.[0];
  assert.ok(install);
  assert.match(install, /aria-labelledby="install-title"/);
  assert.doesNotMatch(install, /install-recommended/);
  assert.match(install, /<div class="install-primary page-width">\s*<h2 id="install-title">Install\/<wbr>Upgrade<\/h2>/);
  assert.match(install, /<p>A single shell command installs or upgrades ktiler\.<\/p>\s*<div class="install-terminal">/);
  assert.match(install, /href="\/install\.sh">Download installer<\/a>\s*<a href="[^"]+">GitHub/);
  assert.match(install, /<summary>Verify checksum<\/summary>[\s\S]*?<summary>Install from File<\/summary>/);
  assert.match(install, /<code>curl -fsSL https:\/\/ktiler\.org\/install\.sh <span[^>]*>\| sh<\/span><\/code>[\s\S]*href="\/install\.sh"/);
  assert.match(install, /<span>Terminal<\/span>\s*<svg class="install-terminal-controls"[^>]*aria-hidden="true"/);
  assert.doesNotMatch(install, /install-terminal-tab/);
  assert.match(install, /class="install-terminal-pane"[\s\S]*<button class="install-terminal-copy" type="button" disabled>[\s\S]*?Copy command\s*<\/button>/);
  assert.match(install, /<noscript>Select the command to copy it manually\.<\/noscript>/);
  assert.match(install, /role="status"/);
  assert.match(home, /src="\/showcase\.js"/);
  assert.match(home, /src="\/install-terminal\.js"/);
  assert.match(home, /href="\/keycaps\.css"/);
  assert.doesNotMatch(home, /<kbd(?! class="keycap")/);
  const monitorShortcuts = home.match(/<section[^>]*aria-labelledby="monitors-title"[\s\S]*?<\/section>/)?.[0];
  assert.ok(monitorShortcuts);
  assert.deepEqual([...monitorShortcuts.matchAll(/<span class="keycap-face">([^<]+)<\/span>/g)].map((match) => match[1]),
    ["Alt", "Shift", "W", "A", "S", "D"]);
  assert.match(home, /Install <strong>ktiler<\/strong>/);
  assert.match(home, /<nav aria-label="Main">\s*<a href="\/" aria-current="page">Home<\/a>\s*<a href="#install">Install\/Upgrade<\/a>/);
  assert.match(home, /class="tiling-tip showcase-keypress" hidden/);
  assert.match(home, /href="\/window-apps\.css"/);
  assert.doesNotMatch(home, /showcase-controls|Play demo|Pause animation/);
  assert.doesNotMatch(home, /src="\/app\.js"/);
  assert.doesNotMatch(home, /desktop-(?:before|after)/);
  const header = (page) => page.match(/<header class="site-header page-width">[\s\S]*?<\/header>/)?.[0]
    ?.replace(' aria-current="page"', "")
    .replace('href="#install"', 'href="/#install"')
    .replace(/<details class="lang-switcher">[\s\S]*?<\/details>/, "<details class=\"lang-switcher\"></details>");
  assert.ok(header(home));
  const simulator = await (await get("/simulator/")).text();
  for (const page of [simulator, await (await get("/simulator")).text()]) {
    assert.match(page, /<main class="simulator page-width"/);
    assert.match(page, /id="workspace"/);
    assert.match(page, /href="\/keycaps\.css"/);
    assert.match(page, /href="\/window-apps\.css"/);
    assert.doesNotMatch(page.match(/<[^>]+id="workspace"[^>]*>/)[0], /\btabindex\b/i);
    assert.match(page, /src="\/app\.js"/);
    assert.match(page, /href="\/simulator\/" aria-current="page"/);
    assert.equal(header(page), header(home));
    assert.doesNotMatch(page, /class="footer-credit"/);
  }
  const help = await (await get("/help/")).text();
  assert.equal(header(help), header(home));
  const gaps = help.match(/<section id="window-gap"[\s\S]*?<\/section>/)?.[0];
  assert.match(gaps, /Window gap[\s\S]*Display edge gap[\s\S]*Double gap between adjacent displays/);
  assert.match(help, /href="\/keycaps\.css"/);
  const shortcuts = help.match(/<section id="shortcuts"[\s\S]*?<\/section>/)?.[0];
  assert.ok(shortcuts);
  assert.match(shortcuts, /aria-label="Direction keys: W up, A left, S down, D right"/);
  assert.deepEqual([...shortcuts.matchAll(/data-direction="(\w+)"[^>]*><span class="keycap-face">([WASD])<\/span>/g)]
    .map(([, direction, legend]) => [direction, legend]), [["up", "W"], ["left", "A"], ["down", "S"], ["right", "D"]]);
  assert.doesNotMatch(help, /<kbd(?! class="keycap")/);
  const independentShortcuts = [...shortcuts.matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)]
    .map(([, label, chord]) => [label, [...chord.matchAll(/<span class="keycap-face">([^<]+)<\/span>/g)]
      .map((match) => match[1]).join("+")]);
  assert.deepEqual(independentShortcuts.slice(2), [
    ["Binary layout", "Alt+Shift+1"], ["Columns layout", "Alt+Shift+2"], ["Rows layout", "Alt+Shift+3"],
    ["Rotate right", "Alt+Shift+R"], ["Rotate left", "Alt+Shift+E"],
    ["Pause / resume tiling", "Alt+Shift+K"],
  ]);
  for (const page of [home, help]) {
    const footer = page.match(/<footer class="site-footer page-width">[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer);
    assert.match(footer, /class="brand"[\s\S]*?<p class="footer-credit">[\s\S]*?<nav aria-label="Footer">/);
    assert.match(footer, /<a href="https:\/\/jordanarseno\.com">Jordan Arsenault<\/a> · <a href="mailto:jordan@ktiler\.org">jordan@ktiler\.org<\/a>/);
    assert.match(footer, /href="\/LICENSE\.md">MIT License<\/a>/);
  }
  for (const id of ["compatibility", "shortcuts", "layouts", "window-gap", "spread-resize", "pause"]) {
    assert.ok(help.includes(`id="${id}"`), `Missing help section: ${id}`);
  }
  assert.doesNotMatch(help, /Finish setup|id="setup"|href="#setup"/);
  const compatibility = help.match(/<section id="compatibility"[\s\S]*?<\/section>/)?.[0];
  assert.ok(compatibility);
  assert.match(compatibility, /id="note-ubuntu-26-04" popover>[^<]*Kubuntu 26\.04 LTS[^<]*Kubuntu 24\.04 LTS/);
  assert.match(compatibility, /Fedora KDE Plasma Desktop or Kinoite/);
  assert.match(compatibility, /<summary>How do I check\?<\/summary>/);
  assert.match(compatibility, /About this System[\s\S]*Graphics Platform: Wayland/);
  for (const name of ["showcase", "display-view", "window-previews", "keycaps", "install-terminal", "i18n-runtime", "lang-ui", "compatibility"]) {
    const module = await get(`/${name}.js`, { method: "HEAD" });
    assert.equal(module.status, 200);
    assert.match(module.headers.get("content-type"), /^text\/javascript/);
  }
  const previews = await (await get("/window-previews.js")).text();
  assert.match(previews, /class="browser-address">https:\/\/ktiler\.org</);
  const browserTabs = previews.match(/class="browser-tabs">([\s\S]*?)<span class="app-bar browser-toolbar"/)?.[1];
  assert.ok(browserTabs, "Chrome has a tab strip above the toolbar");
  assert.match(browserTabs, /class="browser-tab browser-tab-active">\s*<img [^>]*src="\/ktiler-icon\.png"/);
  assert.match(browserTabs, /ktiler<span class="browser-tab-context"[\s\S]*?"browser-tab-close"/);
  assert.match(browserTabs, /browserTabShopping[\s\S]*?browserTabVim[\s\S]*?"browser-tab-add"/);
  assert.match(previews, /class="browser-home-monitors"/);
  const artwork = previews.match(/class="image-canvas">\s*(<svg\b[\s\S]*?<\/svg>)/)?.[1];
  assert.ok(artwork, "The Image Editor has an SVG artboard");
  assert.match(artwork, /preserveAspectRatio="xMidYMid meet"/);
  assert.match(artwork, /class="image-ridge"[\s\S]*?<circle\b[\s\S]*?class="image-guides"/);
  const logo = await get("/kde-icon.png", { method: "HEAD" });
  assert.equal(logo.status, 200);
  assert.equal(logo.headers.get("content-type"), "image/png");
  const mascot = await get("/site-images/konqi.svg", { method: "HEAD" });
  assert.equal(mascot.status, 200);
  assert.equal(mascot.headers.get("content-type"), "image/svg+xml");
  const credits = await (await get("/THIRD-PARTY.md")).text();
  assert.match(credits, /KDE Press Kit/);
  assert.match(credits, /Konqi[\s\S]*Tyson Tan[\s\S]*CC BY-SA/);
  assert.match(credits, /Peiwen Lu’s[\s\S]*https:\/\/codepen\.io\/P233\/pen\/nqrawW[\s\S]*MIT/);
  assert.match(await (await get("/licenses/LGPL-2.1.txt")).text(), /GNU LESSER GENERAL PUBLIC LICENSE/);
  const logoSource = await get("/licenses/kde-logo-blue-transparent-source.svg", { method: "HEAD" });
  assert.equal(logoSource.status, 200);
  assert.equal(logoSource.headers.get("content-type"), "image/svg+xml");
  const errorPage = await (await get("/404.html")).text();
  assert.match(errorPage, /<h1>Page not found<\/h1>/);
  assert.match(errorPage, /<meta name="robots" content="noindex">/);
  assert.equal((await get("/package.json")).status, 404);
  assert.equal((await get("/themes/index.mjs")).status, 404);
  const loader = await get("/themes/loader.js");
  assert.equal(loader.status, 200);
  assert.match(loader.headers.get("content-type"), /^text\/javascript/);
  for (const theme of siteThemes.keys()) {
    assert.equal((await get(`/themes/${theme}/theme.css`, { method: "HEAD" })).status, 200);
    assert.equal((await get(`/themes/${theme}/theme.js`, { method: "HEAD" })).status, 200);
  }
  for (const html of [home, simulator, help, errorPage]) {
    assert.match(html, /<script src="\/themes\/loader\.js"><\/script>/);
    assert.doesNotMatch(html, /data-theme-(?:override|year)=/);
  }

  await t.test("crawler files and structured data agree on the canonical pages", async () => {
    const site = "https://ktiler.org";
    const pages = [
      ["/", home, ["WebSite", "WebPage", "SoftwareApplication", "SoftwareSourceCode"]],
      ["/simulator/", simulator, ["WebPage", "WebApplication"]],
      ["/help/", help, ["TechArticle"]],
    ];
    const byId = new Map();
    for (const [path, html, types] of pages) {
      assert.equal(html.match(/<link rel="canonical" href="([^"]+)">/)?.[1], site + path);
      assert.match(html, /<link rel="describedby" href="\/llms\.txt">/);
      assert.match(html, /<meta name="description" content="[^"]+">/);
      assert.doesNotMatch(html, /href="\/(?:help|simulator)(?=["#])/);
      const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]);
      assert.equal(schema["@context"], "https://schema.org");
      const nodes = schema["@graph"] ?? [schema];
      assert.deepEqual(nodes.map((node) => node["@type"]), types);
      for (const node of nodes) {
        if (node["@type"] !== "SoftwareSourceCode") assert.equal(node.url, site + path);
        assert.ok(node["@id"].startsWith(`${site}${path}#`));
        assert.ok(!byId.has(node["@id"]));
        byId.set(node["@id"], node);
      }
    }

    const desktop = byId.get(`${site}/#ktiler`);
    const demo = byId.get(`${site}/simulator/#demo`);
    const guide = byId.get(`${site}/help/#guide`);
    const source = byId.get(`${site}/#source`);
    assert.equal(desktop.softwareHelp["@id"], guide["@id"]);
    assert.equal(desktop.installUrl, `${site}/#install`);
    assert.equal(desktop.downloadUrl, undefined);
    assert.deepEqual(desktop.author, {
      "@type": "Person",
      "@id": `${site}/#jordan-arsenault`,
      name: "Jordan Arsenault",
      url: "https://jordanarseno.com",
      email: "mailto:jordan@ktiler.org",
    });
    assert.deepEqual(guide.author, desktop.author);
    assert.equal(source.codeRepository, "https://github.com/jars/ktiler");
    assert.equal(source.targetProduct["@id"], desktop["@id"]);
    assert.equal(demo.about["@id"], desktop["@id"]);
    assert.equal(guide.about["@id"], desktop["@id"]);
    assert.equal(demo.softwareRequirements, undefined);

    const robots = await get("/robots.txt");
    assert.equal(robots.status, 200);
    assert.match(robots.headers.get("content-type"), /^text\/plain\b/);
    assert.match(await robots.text(), /^User-agent: \*\nAllow: \/\n\nSitemap: https:\/\/ktiler\.org\/sitemap\.xml\s*$/);

    const sitemap = await get("/sitemap.xml");
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get("content-type"), /^application\/xml\b/);
    const xml = await sitemap.text();
    assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"\s+xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml">/);
    const expectedLocs = ["home", "simulator", "help"].flatMap((page) =>
      locales.map((locale) => pageUrl(locale, page)));
    assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url), expectedLocs);
    for (const block of xml.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
      const alternates = [...block.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)]
        .map(([, code]) => code);
      assert.deepEqual(alternates, [...locales.map((locale) => locale.code), "x-default"]);
    }

    const llms = await get("/llms.txt");
    assert.equal(llms.status, 200);
    assert.match(llms.headers.get("content-type"), /^text\/plain\b/);
    const text = await llms.text();
    assert.match(text, /^# ktiler\n\n> /);
    assert.match(text, /KDE Plasma 6\.3 or newer in a Wayland session/);
    for (const path of ["/#install", "/simulator/", "/help/", "/help/#compatibility"]) {
      assert.ok(text.includes(`](${site}${path})`), `Missing llms.txt link to ${path}`);
    }
    assert.ok(text.includes("(mailto:jordan@ktiler.org)"), "Missing llms.txt contact email");
  });

  await t.test("multilingual pages have valid catalogs, reciprocal hreflang, localized JSON-LD, and llms.txt", async () => {
    assert.equal(validateCatalogs({ fresh: true }), true);
    const site = "https://ktiler.org";
    const expectedHreflangs = [...locales.map((locale) => locale.code), "x-default"];

    for (const locale of locales) {
      for (const page of ["home", "simulator", "help"]) {
        const pathname = pagePath(locale, page);
        const response = await get(pathname);
        assert.equal(response.status, 200, `Expected 200 for ${pathname}`);
        assert.match(response.headers.get("content-type"), /^text\/html; charset=utf-8$/);
        const html = await response.text();

        assert.ok(html.includes(`<html lang="${locale.code}">`), `${pathname} missing lang="${locale.code}"`);
        assert.equal(html.match(/<link rel="canonical" href="([^"]+)">/)?.[1], pageUrl(locale, page));
        assert.equal(html.match(/<link rel="describedby" href="([^"]+)">/)?.[1], llmsPath(locale));
        assert.equal(html.match(/<meta property="og:locale" content="([^"]+)">/)?.[1], locale.ogLocale);

        const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)];
        assert.deepEqual(alternates.map(([, code]) => code), expectedHreflangs);
        for (const [, code, href] of alternates) {
          const target = code === "x-default" ? locales[0] : locales.find((entry) => entry.code === code);
          assert.equal(href, pageUrl(target, page));
        }

        const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1]);
        const nodes = schema["@graph"] ?? [schema];
        for (const node of nodes) {
          if (node["@type"] !== "SoftwareSourceCode") {
            assert.equal(node.inLanguage, locale.code, `${pathname} schema node ${node["@type"]} inLanguage`);
          }
        }
        if (page === "home") {
          const app = nodes.find((node) => node["@type"] === "SoftwareApplication");
          assert.equal(app["@id"], `${site}/#ktiler`);
          assert.equal(app.softwareHelp["@id"], `${pageUrl(locale, "help")}#guide`);
        }
        if (page === "home" || page === "simulator") {
          const runtime = JSON.parse(html.match(/<script type="application\/json" id="ktiler-i18n">([\s\S]*?)<\/script>/)[1]);
          const { heroTitle, tagline } = loadCatalog(locale).home;
          assert.equal(runtime.apps.browserTitle, heroTitle);
          assert.equal(runtime.apps.browserTagline, tagline);
        }
        if (locale.code === "en") {
          assert.ok(html.includes('<script type="application/json" id="ktiler-locales">'));
        } else {
          assert.ok(!html.includes('id="ktiler-locales"'));
        }
        assert.ok(html.includes('<details class="lang-switcher">'));
        assert.ok(html.includes('<script type="module" src="/lang-ui.js"></script>'));
        if (page !== "simulator") {
          assert.ok(html.includes(`© <span data-copyright-year>${new Date().getFullYear()}</span>`), pathname);
        }
      }

      const llmsResponse = await get(llmsPath(locale));
      assert.equal(llmsResponse.status, 200, `Expected 200 for ${llmsPath(locale)}`);
      assert.match(llmsResponse.headers.get("content-type"), /^text\/plain; charset=utf-8$/);
      const llmsText = await llmsResponse.text();
      assert.ok(llmsText.includes(`${pageUrl(locale, "home")}#install`));
      assert.ok(llmsText.includes(pageUrl(locale, "simulator")));
      assert.ok(llmsText.includes(`${pageUrl(locale, "help")}#compatibility`));
      for (const other of locales.filter((entry) => entry.code !== locale.code)) {
        assert.ok(llmsText.includes(`${site}${llmsPath(other)}`), `${llmsPath(locale)} missing link to ${other.code}`);
      }
    }

    const frHelp = await (await get("/fr/help/")).text();
    assert.match(frHelp, /AZERTY[\s\S]*ZQSD/);
  });
});

test("the footer follows local New Year in open and resumed tabs", (t) => {
  const originalZone = process.env.TZ;
  t.after(() => {
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  });
  process.env.TZ = "America/Halifax";
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.parse("2028-01-01T03:59:59Z") });
  const year = { textContent: "2026" };
  const doc = new EventTarget();
  doc.querySelector = (selector) => selector === "[data-copyright-year]" ? year : null;
  setupCopyrightYear(doc);
  assert.equal(year.textContent, "2027");
  t.mock.timers.tick(1000);
  assert.equal(year.textContent, "2028");

  process.env.TZ = "America/Vancouver";
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(year.textContent, "2027");
});

test("language banner matcher respects user language priority and avoids unwanted prompts", () => {
  const suggestions = locales.slice(1).map((locale) => ({ code: locale.code, href: pagePath(locale, "home") }));
  assert.equal(matchSuggestedLocale(["de-AT", "en-US"], suggestions)?.code, "de");
  assert.equal(matchSuggestedLocale(["en-US", "de-DE"], suggestions), null);
  assert.equal(matchSuggestedLocale(["es-MX"], suggestions)?.code, "es");
  assert.equal(matchSuggestedLocale(["pt-BR"], suggestions)?.code, "pt-BR");
  assert.equal(matchSuggestedLocale(["pt-PT"], suggestions)?.code, "pt-BR");
  assert.equal(matchSuggestedLocale(["fr-CA"], suggestions)?.code, "fr");
  assert.equal(matchSuggestedLocale(["zh-Hans-CN"], suggestions)?.code, "zh-CN");
  assert.equal(matchSuggestedLocale(["zh-CN"], suggestions)?.code, "zh-CN");
  assert.equal(matchSuggestedLocale(["zh-TW"], suggestions), null);
  assert.equal(matchSuggestedLocale(["zh-Hant-HK"], suggestions), null);
  assert.equal(matchSuggestedLocale(["ja-JP"], suggestions)?.code, "ja");
  assert.equal(matchSuggestedLocale(["pl-PL"], suggestions)?.code, "pl");
  assert.equal(matchSuggestedLocale(["it-IT"], suggestions)?.code, "it");
  assert.equal(matchSuggestedLocale(["ko-KR"], suggestions)?.code, "ko");
  assert.equal(matchSuggestedLocale(["ru-RU"], suggestions)?.code, "ru");
  assert.equal(matchSuggestedLocale(["sv-SE"], suggestions)?.code, "sv");
  assert.equal(matchSuggestedLocale(["nb-NO", "da-DK"], suggestions), null);
});

test("simulator engine status messages localize cleanly across supported languages", () => {
  const de = loadCatalog("de").runtime;
  const ja = loadCatalog("ja").runtime;
  const pl = loadCatalog("pl").runtime;
  const ko = loadCatalog("ko").runtime;
  const ru = loadCatalog("ru").runtime;
  const sv = loadCatalog("sv").runtime;
  assert.equal(formatEngineStatus("Selected window 3.", de), "Fenster 3 ausgewählt.");
  assert.equal(formatEngineStatus("Swapped windows 1 and 2.", de), "Fenster 1 und 2 getauscht.");
  assert.equal(formatEngineStatus("No display to the right.", de), "Kein Bildschirm rechts.");
  assert.equal(formatEngineStatus("Display 4 is empty.", de), "Bildschirm 4 ist leer.");
  assert.equal(formatEngineStatus("Window 2 → display 3.", de), "Fenster 2 → Bildschirm 3.");
  assert.equal(formatEngineStatus("Rotated clockwise.", ja), "時計回りに回転しました。");
  assert.equal(formatEngineStatus("Window 2 → display 3.", ja), "ウィンドウ 2 → ディスプレイ 3。");
  assert.equal(formatEngineStatus("Swapped windows 1 and 2.", pl), "Zamieniono okna 1 i 2.");
  assert.equal(formatEngineStatus("Window 2 → display 3.", ko), "창 2 → 디스플레이 3.");
  assert.equal(formatEngineStatus("Rotated counterclockwise.", ru), "Повёрнуто против часовой стрелки.");
  assert.equal(formatEngineStatus("Window 2 → display 3.", sv), "Fönster 2 → skärm 3.");
});

test("holiday schedule resolves exact browser-local dates including Chinese New Year, Nowruz, and Gregorian Easter", () => {
  const knownChineseNewYears = [
    [2025, 1, 29],
    [2026, 2, 17],
    [2027, 2, 6],
    [2028, 1, 26],
    [2029, 2, 13],
    [2030, 2, 3],
    [2034, 2, 19],
  ];
  for (const [year, month, day] of knownChineseNewYears) {
    assert.deepEqual(getChineseNewYearDate(year), { month, day }, `Chinese New Year ${year}`);
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day)), "chinese-new-year");
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day - 1)), null);
    const nextDayExpected = month === 2 && day + 1 === 14 ? "valentines" : null;
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day + 1)), nextDayExpected);
  }

  const knownZodiacs = [
    [2020, "Metal", "Rat"],
    [2021, "Metal", "Ox"],
    [2022, "Water", "Tiger"],
    [2023, "Water", "Rabbit"],
    [2024, "Wood", "Dragon"],
    [2025, "Wood", "Snake"],
    [2026, "Fire", "Horse"],
    [2027, "Fire", "Goat"],
    [2028, "Earth", "Monkey"],
    [2029, "Earth", "Rooster"],
    [2030, "Metal", "Dog"],
    [2031, "Metal", "Pig"],
    [2032, "Water", "Rat"],
    [2057, "Fire", "Ox"],
    [2089, "Earth", "Rooster"],
  ];
  for (const [year, element, animal] of knownZodiacs) {
    assert.deepEqual(getChineseZodiac(year), { element, animal }, `Chinese zodiac ${year}`);
  }

  const knownPersianNewYears = [
    [2025, 3, 21],
    [2026, 3, 21],
    [2027, 3, 21],
    [2028, 3, 20],
    [2029, 3, 20],
    [2030, 3, 21],
    [2032, 3, 20],
  ];
  for (const [year, month, day] of knownPersianNewYears) {
    assert.deepEqual(getPersianNewYearDate(year), { month, day }, `Nowruz ${year}`);
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day)), "persian-new-year");
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day - 1)), null);
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day + 1)), null);
  }

  const knownEasters = [
    [2025, 4, 20],
    [2026, 4, 5],
    [2027, 3, 28],
    [2028, 4, 16],
    [2029, 4, 1],
    [2030, 4, 21],
  ];
  for (const [year, month, day] of knownEasters) {
    assert.deepEqual(getEasterDate(year), { month, day }, `Easter ${year}`);
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day)), "easter");
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day - 1)), null);
    assert.equal(resolveThemeForDate(new Date(year, month - 1, day + 1)), null);
  }

  assert.equal(resolveThemeForDate(new Date(2026, 0, 1)), "new-years");
  assert.equal(resolveThemeForDate(new Date(2026, 1, 14)), "valentines");
  assert.equal(resolveThemeForDate(new Date(2026, 2, 17)), "st-patricks");
  assert.equal(resolveThemeForDate(new Date(2026, 9, 31)), "halloween");
  assert.equal(resolveThemeForDate(new Date(2026, 11, 25)), "christmas");

  // Non-holidays return null, and every year has exactly 8 distinct holiday dates.
  for (const year of [2026, 2027, 2028]) {
    const matched = new Map();
    for (let d = new Date(year, 0, 1); d.getFullYear() === year; d.setDate(d.getDate() + 1)) {
      const theme = resolveThemeForDate(d);
      if (theme) matched.set(theme, (matched.get(theme) ?? 0) + 1);
    }
    assert.deepEqual([...matched.entries()].sort(), [...siteThemes.keys()].sort().map((name) => [name, 1]));
  }
});

test("dev server --theme and --year flags parse overrides and inject HTML attributes for off-holiday testing", async (t) => {
  assert.deepEqual(parseDevCliArgs([]), { help: false, theme: null, year: null });
  assert.deepEqual(parseDevCliArgs(["--help"]), { help: true, theme: null, year: null });
  for (const theme of [...siteThemes.keys(), "none"]) {
    assert.deepEqual(parseDevCliArgs(["--theme", theme]), { help: false, theme, year: null });
    assert.deepEqual(parseDevCliArgs([`--theme=${theme}`]), { help: false, theme, year: null });
  }
  assert.deepEqual(parseDevCliArgs(["--theme", "chinese-new-year", "--year", "2027"]), {
    help: false,
    theme: "chinese-new-year",
    year: 2027,
  });
  assert.deepEqual(parseDevCliArgs(["--year=2024", "--theme=chinese-new-year"]), {
    help: false,
    theme: "chinese-new-year",
    year: 2024,
  });
  for (const invalid of [
    ["--christmas"],
    ["--theme"],
    ["--theme="],
    ["--year"],
    ["--year="],
    ["--help", "--theme", "christmas"],
    ["--help", "--year", "2026"],
    ["--theme", "none", "--year", "2026"],
    ["--theme", "christmas", "--theme", "easter"],
    ["--year", "2026", "--year", "2027"],
  ]) {
    assert.throws(() => parseDevCliArgs(invalid), /Usage: bun run dev \[--theme <name\|none>\] \[--year <YYYY>\]/);
  }
  assert.throws(() => parseDevCliArgs(["--theme", "unknown"]), /Unknown theme "unknown"/);
  for (const badYear of ["26", "20265", "abcd"]) {
    assert.throws(() => parseDevCliArgs(["--theme", "chinese-new-year", "--year", badYear]), /Invalid year/);
  }

  for (const { label, args, banner, attr } of [
    {
      label: "--theme halloween",
      args: ["--theme", "halloween"],
      banner: /theme override: halloween\)$/,
      attr: 'data-theme-override="halloween"',
    },
    {
      label: "--theme none",
      args: ["--theme", "none"],
      banner: /theme override: none\)$/,
      attr: 'data-theme-override="none"',
    },
    {
      label: "--theme chinese-new-year --year 2024",
      args: ["--theme", "chinese-new-year", "--year", "2024"],
      banner: /theme override: chinese-new-year, year: 2024\)$/,
      attr: 'data-theme-override="chinese-new-year" data-theme-year="2024"',
    },
  ]) {
    await t.test(label, async (st) => {
      const { origin, message } = await startPreview(st, { args });
      assert.match(message, banner);

      for (const [pathname, lang] of [
        ["/", "en"],
        ["/simulator/", "en"],
        ["/help/", "en"],
        ["/de/", "de"],
        ["/ja/help/", "ja"],
        ["/ko/", "ko"],
        ["/ru/help/", "ru"],
        ["/sv/", "sv"],
        ["/404.html", "en"],
      ]) {
        const html = await (await fetch(`${origin}${pathname}`)).text();
        assert.ok(html.includes(`<html lang="${lang}" ${attr}>`), `${pathname} missing ${attr}`);
        assert.ok(html.includes('<script src="/themes/loader.js"></script>'));
      }
    });
  }
});
