const defaultRuntime = {
  copy: {
    copied: "Copied",
    manualFallback: "Couldn’t copy. Select the command and copy it manually.",
    selectedManual: "Command selected. Copy it manually.",
  },
  modes: {
    binary: "Binary",
    columns: "Columns",
    horizontal: "Rows",
    layoutDescription: "{mode} layout",
  },
  display: {
    name: "Display {n}",
    activate: "Activate display {n}",
    empty: "Empty",
    resizeVertical: "Resize vertical boundary on display {n}",
    resizeHorizontal: "Resize horizontal boundary on display {n}",
    resizeTitle: "Drag to resize neighboring tiles",
  },
  directions: {
    up: "Up",
    left: "Left",
    down: "Down",
    right: "Right",
  },
  shortcutGroups: {
    focus: "Focus",
    move: "Move",
    layout: "Layout",
    rotate: "Rotate",
    rotateRight: "Right",
    rotateLeft: "Left",
  },
  tutorial: {
    focusUp: "Focus {window} above.",
    focusLeft: "Focus {window} to the left.",
    focusDown: "Focus {window} below.",
    focusRight: "Focus {window} to the right.",
    moveSelectedUp: "Move {window} up to Display {display}.",
    moveSelectedLeft: "Move {window} left to Display {display}.",
    moveSelectedDown: "Move {window} down to Display {display}.",
    moveSelectedRight: "Move {window} right to Display {display}.",
    moveUnselectedUp: "Select {window}, then move it up to Display {display}.",
    moveUnselectedLeft: "Select {window}, then move it left to Display {display}.",
    moveUnselectedDown: "Select {window}, then move it down to Display {display}.",
    moveUnselectedRight: "Select {window}, then move it right to Display {display}.",
  },
  status: {
    minDisplaySize: "Minimum display size: 320 × 240.",
    noActiveWindow: "No active window.",
    selectedWindow: "Selected window {window}.",
    swappedWindows: "Swapped windows {first} and {second}.",
    noDisplayUp: "No display above.",
    noDisplayLeft: "No display to the left.",
    noDisplayDown: "No display below.",
    noDisplayRight: "No display to the right.",
    displayEmpty: "Display {display} is empty.",
    movedWindow: "Window {window} → display {display}.",
    rotatedClockwise: "Rotated clockwise.",
    rotatedCounterclockwise: "Rotated counterclockwise.",
  },
  apps: {
    names: {
      terminal: "Terminal",
      code: "Code Editor",
      browser: "Chrome",
      solitaire: "Solitaire",
      sheet: "Spreadsheet",
      image: "Image Editor",
      files: "File Manager",
      notes: "Notes",
      music: "Music Player",
      calendar: "Calendar",
    },
    numbered: "{name} {n}",
    browserTabShopping: "Window Shopping",
    browserTabVim: "How to Exit Vim",
    browserNav: ["Home", "Install", "Simulator", "Help", "GitHub"],
    browserTitle: "Automatic window tiling for KDE Plasma",
    browserTagline: "Make room for what’s next.",
    browserInstall: "Install ktiler",
    sheetRows: ["Plan", "Draft", "Review"],
    filesHome: "Home",
    filesNav: ["Home", "Recent", "Projects"],
    filesFolders: ["Assets", "Docs", "Tests", "Layouts", "Themes", "Notes"],
    notesTitle: "Layout ideas",
    musicTrack: "Blue Hour",
    musicGenre: "Instrumental",
    calendarMonth: "June 2026",
    calendarDays: ["M", "T", "W", "T", "F", "S", "S"],
  },
};

function merge(base, override) {
  if (!override || typeof override !== "object" || Array.isArray(override)) {
    return override === undefined ? base : override;
  }
  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value && typeof value === "object" && !Array.isArray(value)
      && base?.[key] && typeof base[key] === "object" && !Array.isArray(base[key])) {
      result[key] = merge(base[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

let cached;

export function getRuntimeStrings() {
  if (cached) return cached;
  let embedded;
  if (typeof document !== "undefined") {
    const script = document.getElementById("ktiler-i18n");
    if (script?.textContent) {
      try {
        embedded = JSON.parse(script.textContent);
      } catch {
        // Fall back to defaults if the embedded JSON cannot be parsed.
      }
    }
  }
  cached = merge(defaultRuntime, embedded);
  return cached;
}

export function formatMessage(template, values = {}) {
  return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) =>
    values[key] === undefined ? `{${key}}` : String(values[key]));
}

export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function formatEngineStatus(message, strings = getRuntimeStrings()) {
  if (!message) return "";
  const s = strings.status;
  if (message === "Minimum display size: 320 × 240.") return s.minDisplaySize;
  if (message === "No active window.") return s.noActiveWindow;
  if (message === "Rotated clockwise.") return s.rotatedClockwise;
  if (message === "Rotated counterclockwise.") return s.rotatedCounterclockwise;

  let match = message.match(/^Selected window (\d+)\.$/);
  if (match) return formatMessage(s.selectedWindow, { window: match[1] });

  match = message.match(/^Swapped windows (\d+) and (\d+)\.$/);
  if (match) return formatMessage(s.swappedWindows, { first: match[1], second: match[2] });

  match = message.match(/^No display to the (up|left|down|right)\.$/);
  if (match) {
    const key = `noDisplay${match[1][0].toUpperCase()}${match[1].slice(1)}`;
    return s[key] ?? message;
  }

  match = message.match(/^Display (\d+) is empty\.$/);
  if (match) return formatMessage(s.displayEmpty, { display: match[1] });

  match = message.match(/^Window (\d+) → display (\d+)\.$/);
  if (match) return formatMessage(s.movedWindow, { window: match[1], display: match[2] });

  return message;
}
