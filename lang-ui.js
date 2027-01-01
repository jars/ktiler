const STORAGE_KEY = "ktiler-lang-banner-dismissed";

function readDismissed() {
  try {
    return window.localStorage?.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeDismissed() {
  try {
    window.localStorage?.setItem(STORAGE_KEY, "1");
  } catch {
    // Ignore storage restrictions in private browsing modes.
  }
}

export function matchSuggestedLocale(preferredLanguages, suggestions) {
  if (!Array.isArray(preferredLanguages) || !Array.isArray(suggestions) || !suggestions.length) {
    return null;
  }
  const byExact = new Map(suggestions.map((entry) => [entry.code.toLowerCase(), entry]));
  const byBase = new Map();
  for (const entry of suggestions) {
    const base = entry.code.toLowerCase().split("-")[0];
    if (!byBase.has(base)) byBase.set(base, entry);
  }

  for (const raw of preferredLanguages) {
    if (typeof raw !== "string") continue;
    const tag = raw.trim().toLowerCase().replaceAll("_", "-");
    if (!tag) continue;
    const base = tag.split("-")[0];
    if (base === "en") return null;
    if (byExact.has(tag)) return byExact.get(tag);
    if (tag.startsWith("zh-hans")) return byExact.get("zh-cn") ?? null;
    if (tag.startsWith("zh-hant") || tag === "zh-tw" || tag === "zh-hk" || tag === "zh-mo") continue;
    if (byBase.has(base)) return byBase.get(base);
  }
  return null;
}

export function setupCopyrightYear(doc = document) {
  const year = doc.querySelector("[data-copyright-year]");
  if (!year) return;

  let timer;
  function update() {
    clearTimeout(timer);
    const now = new Date();
    year.textContent = String(now.getFullYear());
    // Schedule at local midnight, including on days when the UTC offset changes.
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    timer = setTimeout(update, midnight - now);
  }
  update();
  doc.addEventListener("visibilitychange", update);
}

function setupLanguageSwitcher() {
  const switcher = document.querySelector(".lang-switcher");
  if (!switcher) return;

  document.addEventListener("click", (event) => {
    if (switcher.open && !switcher.contains(event.target)) {
      switcher.open = false;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && switcher.open) {
      switcher.open = false;
      switcher.querySelector("summary")?.focus();
    }
  });

  for (const link of document.querySelectorAll(".lang-switcher a, .footer-languages a")) {
    link.addEventListener("click", () => {
      if (link.getAttribute("hreflang") === "en") writeDismissed();
    });
  }
}

function setupLanguageBanner() {
  const dataElement = document.getElementById("ktiler-locales");
  if (!dataElement?.textContent || readDismissed()) return;

  let suggestions;
  try {
    suggestions = JSON.parse(dataElement.textContent);
  } catch {
    return;
  }
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
  const match = matchSuggestedLocale(preferred, suggestions);
  if (!match) return;

  const header = document.querySelector(".site-header");
  if (!header) return;

  const banner = document.createElement("aside");
  banner.className = "lang-banner";
  banner.setAttribute("role", "region");
  banner.setAttribute("lang", match.code);
  banner.setAttribute("aria-label", match.action);

  const inner = document.createElement("div");
  inner.className = "lang-banner-inner page-width";

  const copy = document.createElement("p");
  copy.className = "lang-banner-message";
  copy.textContent = match.message;

  const actions = document.createElement("div");
  actions.className = "lang-banner-actions";

  const link = document.createElement("a");
  link.className = "lang-banner-action";
  link.href = match.href;
  link.setAttribute("hreflang", match.code);
  link.setAttribute("lang", match.code);
  link.textContent = match.action;

  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "lang-banner-dismiss";
  dismiss.setAttribute("aria-label", match.dismiss);
  dismiss.textContent = "×";
  dismiss.addEventListener("click", () => {
    writeDismissed();
    banner.remove();
  });

  actions.append(link, dismiss);
  inner.append(copy, actions);
  banner.append(inner);
  header.after(banner);
}

if (typeof document !== "undefined") {
  setupCopyrightYear();
  setupLanguageSwitcher();
  setupLanguageBanner();
}
