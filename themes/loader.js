(() => {
  // Official Purple Mountain / Hong Kong Observatory Chinese New Year dates (MMDD) for 2000-2100.
  const chineseNewYearMMDD = [
    205, 124, 212, 201, 122, 209, 129, 218, 207, 126, // 2000-2009
    214, 203, 123, 210, 131, 219, 208, 128, 216, 205, // 2010-2019
    125, 212, 201, 122, 210, 129, 217, 206, 126, 213, // 2020-2029
    203, 123, 211, 131, 219, 208, 128, 215, 204, 124, // 2030-2039
    212, 201, 122, 210, 130, 217, 206, 126, 214, 202, // 2040-2049
    123, 211, 201, 219, 208, 128, 215, 204, 124, 212, // 2050-2059
    202, 121, 209, 129, 217, 205, 126, 214, 203, 123, // 2060-2069
    211, 131, 219, 207, 127, 215, 205, 124, 212, 202, // 2070-2079
    122, 209, 129, 217, 206, 126, 214, 203, 124, 210, // 2080-2089
    130, 218, 207, 127, 215, 205, 125, 212, 201, 121, // 2090-2099
    209, // 2100
  ];

  function getChineseNewYearDate(year) {
    const entry = chineseNewYearMMDD[year - 2000];
    if (entry) {
      return { month: Math.floor(entry / 100), day: entry % 100 };
    }
    if (typeof Intl === "object" && typeof Intl.DateTimeFormat === "function") {
      try {
        const fmt = new Intl.DateTimeFormat("en-u-ca-chinese", {
          timeZone: "UTC",
          month: "numeric",
          day: "numeric",
        });
        for (let offset = 0; offset <= 32; offset++) {
          const dt = new Date(Date.UTC(year, 0, 20 + offset, 12));
          const parts = fmt.formatToParts(dt);
          const m = Number(parts.find((p) => p.type === "month")?.value);
          const d = Number(parts.find((p) => p.type === "day")?.value);
          if (m === 1 && d === 1) {
            return { month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
          }
        }
      } catch {
        // Ignore unsupported Intl calendar environments.
      }
    }
    return null;
  }

  const chineseElements = ["Wood", "Fire", "Earth", "Metal", "Water"];
  const chineseAnimals = [
    "Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake",
    "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig",
  ];

  function getChineseZodiac(year) {
    const stem = ((year - 4) % 10 + 10) % 10;
    const branch = ((year - 4) % 12 + 12) % 12;
    return {
      element: chineseElements[Math.floor(stem / 2)],
      animal: chineseAnimals[branch],
    };
  }

  // Kazimierz Borkowski's Solar Hijri algorithm for Nowruz (1 Farvardin).
  const persianBreaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181,
    1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178,
  ];

  function getPersianNewYearDate(year) {
    const jy = year - 621;
    let leapJ = -14;
    let jp = persianBreaks[0];
    let jump = 0;
    for (let i = 1; i < persianBreaks.length; i++) {
      const jm = persianBreaks[i];
      jump = jm - jp;
      if (jy < jm) break;
      leapJ += Math.trunc(jump / 33) * 8 + Math.trunc((jump % 33) / 4);
      jp = jm;
    }
    const n = jy - jp;
    leapJ += Math.trunc(n / 33) * 8 + Math.trunc(((n % 33) + 3) / 4);
    if (jump % 33 === 4 && jump - n === 4) leapJ += 1;
    const leapG = Math.trunc(year / 4) - Math.trunc((Math.trunc(year / 100) + 1) * 3 / 4) - 150;
    return { month: 3, day: 20 + leapJ - leapG };
  }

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
    "chinese-new-year": {
      assets: ["theme.css", "theme.js"],
      matches: (month, day, year) => {
        const cny = getChineseNewYearDate(year);
        return Boolean(cny && month === cny.month && day === cny.day);
      },
    },
    valentines: {
      assets: ["theme.css", "theme.js"],
      matches: (month, day) => month === 2 && day === 14,
    },
    "st-patricks": {
      assets: ["theme.css", "theme.js"],
      matches: (month, day) => month === 3 && day === 17,
    },
    "persian-new-year": {
      assets: ["theme.css", "theme.js"],
      matches: (month, day, year) => {
        const nowruz = getPersianNewYearDate(year);
        return month === nowruz.month && day === nowruz.day;
      },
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
    globalThis.__ktilerThemes = {
      themes,
      getChineseNewYearDate,
      getChineseZodiac,
      getPersianNewYearDate,
      getEasterDate,
      resolveThemeForDate,
    };
    return;
  }

  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const override = root.dataset.themeOverride;
  const now = new Date();
  const active = override === "none"
    ? null
    : (override && Object.hasOwn(themes, override) ? override : resolveThemeForDate(now));
  if (!active) return;

  const yearOverride = root.dataset.themeYear;
  const activeYear = /^\d{4}$/.test(yearOverride ?? "") ? Number(yearOverride) : now.getFullYear();

  root.dataset.theme = active;
  if (active === "chinese-new-year") {
    const zodiac = getChineseZodiac(activeYear);
    root.dataset.themeYear = String(activeYear);
    root.dataset.themeElement = zodiac.element.toLowerCase();
    root.dataset.themeAnimal = zodiac.animal.toLowerCase();
  }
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
