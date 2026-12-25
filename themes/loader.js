(() => {
  // Anonymous Gregorian (Meeus/Jones/Butcher) algorithm for Easter Sunday.
  function getEasterDate(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return { month, day };
  }

  const themes = {
    "new-years": {
      assets: ["theme.css", "theme.js"],
      matches: (month, day) => month === 1 && day === 1,
    },
    valentines: {
      assets: ["theme.css", "theme.js"],
      matches: (month, day) => month === 2 && day === 14,
    },
    "st-patricks": {
      assets: ["theme.css", "theme.js"],
      matches: (month, day) => month === 3 && day === 17,
    },
    easter: {
      assets: ["theme.css", "theme.js"],
      matches: (month, day, year) => {
        const easter = getEasterDate(year);
        return month === easter.month && day === easter.day;
      },
    },
    halloween: {
      assets: ["theme.css", "theme.js"],
      matches: (month, day) => month === 10 && day === 31,
    },
    christmas: {
      assets: ["theme.css", "theme.js"],
      matches: (month, day) => month === 12 && day === 25,
    },
  };

  function resolveThemeForDate(date = new Date()) {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    for (const [name, entry] of Object.entries(themes)) {
      if (entry.matches(month, day, year)) return name;
    }
    return null;
  }

  // Expose registry and schedule helpers when evaluated by Node tooling/tests.
  if (typeof globalThis === "object" && typeof document === "undefined") {
    globalThis.__ktilerThemes = { themes, getEasterDate, resolveThemeForDate };
    return;
  }

  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const override = root.dataset.themeOverride;
  const active = override === "none"
    ? null
    : (override && Object.hasOwn(themes, override) ? override : resolveThemeForDate(new Date()));
  if (!active) return;

  root.dataset.theme = active;
  const head = document.head;
  if (!head) return;
  for (const asset of themes[active].assets) {
    const url = `/themes/${active}/${asset}`;
    if (asset.endsWith(".css")) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = url;
      head.append(link);
    } else if (asset.endsWith(".js")) {
      const script = document.createElement("script");
      script.type = "module";
      script.src = url;
      head.append(script);
    }
  }
})();
