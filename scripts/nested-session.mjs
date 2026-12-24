import assert from "node:assert/strict";
import { spawn, execFile, execFileSync } from "node:child_process";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import path from "node:path";
import { buildKWin, buildKWinRelease } from "./build-kwin.mjs";
import { installKWin, planInstallation } from "./install-kwin.mjs";
import { reloadKWin } from "./dev-reload-kwin.mjs";
import { getTiles } from "../engine.js";

if (process.env.KTILER_ISOLATED !== "1" || !process.env.KTILER_TEST_ROOT
  || !process.env.XDG_RUNTIME_DIR.startsWith(`${process.env.KTILER_TEST_ROOT}/`)) {
  throw new Error("Refusing to test on the desktop session");
}
const directory = process.env.KTILER_TEST_ROOT;
const exec = promisify(execFile);
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const dbus = async (service, object, ...args) =>
  (await exec("qdbus6", [service, object, ...args], { timeout: 4000 })).stdout.trim();
const run = (command, args) => execFileSync(command, args, { encoding: "utf8", timeout: 10000 }).trim();
const built = await buildKWin(path.join(directory, "package"));
// Seed an older installation before KWin discovers its installed scripts.
const previous = path.join(directory, "previous-package");
await cp(built.directory, previous, { recursive: true, filter: (source) => source !== built.worker });
const previousMetadata = path.join(previous, "metadata.json");
const metadata = JSON.parse(await readFile(previousMetadata, "utf8"));
metadata.KPlugin.Version = "0.1.53";
delete metadata["X-Ktiler-SettingsWorker"];
await writeFile(previousMetadata, JSON.stringify(metadata));
const previousCode = path.join(previous, "contents/code");
for (const name of ["SettingsWorker.qml", "SettingsWatcher.qml"]) {
  await cp(path.join(built.worker, name), path.join(previousCode, name));
}
const legacyBindings = (await readFile(path.join(built.worker, "bindings.js"), "utf8")).replace(/^.*bind\("Pause",.*\n/m, "");
await writeFile(path.join(previousCode, "bindings.js"), legacyBindings);
await writeFile(path.join(previous, "contents/code/main.js"), built.bundle
  .replace(/^.*bind\("Pause",.*\n/m, "")
  .replace('["Restore", "SpreadResize"', '["Pause", "Restore", "SpreadResize"')
  .replace(/code\/settings-[a-f0-9]{16}\/SettingsWorker\.qml/g, "code/SettingsWorker.qml"));
await installKWin(await planInstallation(previous), { run });
const kwin = spawn("kwin_wayland", [
  "--virtual", "--no-lockscreen", "--no-kactivities",
  "--socket", "ktiler-test", "--width", "1280", "--height", "800", "--output-count", "2",
], {
  stdio: ["ignore", "pipe", "pipe"],
  // Only this private virtual compositor exposes the test input protocol.
  env: { ...process.env, QT_LOGGING_RULES: "kwin_scripting.debug=true", KWIN_WAYLAND_NO_PERMISSION_CHECKS: "1" },
});
let kwinLog = "";
kwin.stdout.on("data", (chunk) => { kwinLog += chunk; });
kwin.stderr.on("data", (chunk) => { kwinLog += chunk; });
let harness;
let tray;
let sequence = 0;
const reports = new Map();
const layoutKeys = { binary: [56, 42, 2], columns: [56, 42, 3], horizontal: [56, 42, 4] }; // Alt+Shift+1/2/3
const pauseKeys = [56, 42, 37]; // Alt+Shift+K
const moveKeys = (right) => [56, 42, right ? 32 : 30]; // Alt+Shift+D/A
async function waitFor(callback, message, timeout = 12000) {
  const until = Date.now() + timeout;
  let last;
  while (Date.now() < until) {
    try { const value = await callback(); if (value) return value; } catch (error) { last = error; }
    await delay(50);
  }
  throw new Error(`${message}${last ? `: ${last.message}` : ""}`);
}
async function request(action = { type: "snapshot" }) {
  const id = ++sequence;
  await dbus("org.ktiler.Test", "/Test", "enqueue", JSON.stringify({ id, action }));
  return waitFor(() => {
    if (!reports.has(id)) return null;
    const report = reports.get(id);
    reports.delete(id);
    if (report.error) throw new Error(report.error);
    return report;
  }, `No test response for ${JSON.stringify(action)}`, 5000);
}
function partition(report) {
  for (const display of report.state.displays) {
    if (!display.windows.length) continue;
    const frames = display.windows.map((id) => report.windows.find((window) => window.id === id).geometry);
    for (const tile of getTiles(display)) {
      const frame = report.windows.find((window) => window.id === tile.windowId).geometry;
      const expected = {
        x: Math.round(display.x + tile.x * display.width),
        y: Math.round(display.y + tile.y * display.height),
      };
      expected.width = Math.round(display.x + (tile.x + tile.width) * display.width) - expected.x;
      expected.height = Math.round(display.y + (tile.y + tile.height) * display.height) - expected.y;
      for (const key of ["x", "y", "width", "height"]) assert.ok(Math.abs(frame[key] - expected[key]) < 0.1, `Unsettled ${key}`);
    }
    const area = frames.reduce((sum, frame) => sum + frame.width * frame.height, 0);
    assert.ok(Math.abs(area - display.width * display.height) < 10, `Output not filled: ${area}`);
    for (const frame of frames) {
      assert.ok(frame.x >= display.x - 1 && frame.y >= display.y - 1);
      assert.ok(frame.x + frame.width <= display.x + display.width + 1);
      assert.ok(frame.y + frame.height <= display.y + display.height + 1);
    }
    for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++) {
      const a = frames[i], b = frames[j];
      assert.ok(Math.min(a.x + a.width, b.x + b.width) <= Math.max(a.x, b.x)
        || Math.min(a.y + a.height, b.y + b.height) <= Math.max(a.y, b.y), "Real windows overlap");
    }
  }
}
async function settled(ready = () => true) {
  return waitFor(async () => {
    const report = await request();
    if (!ready(report)) return null;
    partition(report);
    return report;
  }, "Real window geometry did not settle into a full partition");
}

// Real keys go only to the private compositor through its private test socket.
async function keys(codes) {
  for (const key of codes) await dbus("org.ktiler.Test", "/Test", "key", String(key), "1");
  for (const key of [...codes].reverse()) await dbus("org.ktiler.Test", "/Test", "key", String(key), "0");
  await delay(100);
}

try {
  await waitFor(() => dbus("org.kde.KWin", "/Scripting"), "Isolated KWin did not start");
  harness = spawn(path.join(directory, "harness"), [], {
    env: { ...process.env, WAYLAND_DISPLAY: "ktiler-test", QT_QPA_PLATFORM: "wayland" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let lines = "";
  let ready = false;
  const osdMessages = [];
  const trayItems = [];
  harness.stdout.on("data", (chunk) => {
    lines += chunk;
    const split = lines.split("\n");
    lines = split.pop();
    for (const line of split) {
      if (line === "HARNESS_READY") ready = true;
      if (line.startsWith("OSD ")) osdMessages.push(line.slice(4));
      if (line.startsWith("TRAY ")) trayItems.push(line.slice(5));
      if (line.startsWith("REPORT ")) {
        const report = JSON.parse(line.slice(7));
        reports.set(report.id, report);
      }
    }
  });
  harness.stderr.on("data", (chunk) => { kwinLog += `[client] ${chunk}`; });
  await waitFor(() => ready, "Test application did not start");
  await dbus("org.ktiler.Test", "/Test", "createWindows", "4");
  await dbus("org.ktiler.Test", "/Test", "maximize", "3", "true");
  await delay(500);
  await exec("kpackagetool6", [
    "--type=KWin/Script", "--packageroot", path.join(directory, "package-validation"),
    "--install", built.directory,
  ]);
  console.log("PASS: KPackage accepts the built package in a temporary validation directory");
  const footer = `
const testTimer = new QTimer();
testTimer.interval = 25;
testTimer.timeout.connect(() => callDBus("org.ktiler.Test", "/Test", "org.ktiler.Test", "next", (command) => {
  if (!command) return;
  const message = JSON.parse(command);
  try {
    const action = message.action;
    if (action.type === "begin-native-resize") {
      ktiler.perform({ type: "select-window", id: action.id });
      workspace.slotWindowResize();
    } else if (action.type === "restore-minimized") {
      const window = workspace.windowList().find((window) => window.caption === action.caption);
      if (window) window.minimized = false;
    } else if (action.type === "toggle-maximize") {
      if (action.vertical) workspace.slotWindowMaximizeVertical();
      else workspace.slotWindowMaximize();
    } else if (action.type === "native-probe") {
      const root = workspace.rootTile(workspace.screens[0], workspace.currentDesktop);
      console.log("[ktiler probe] split=" + typeof root.split + ", resizeByPixels=" + typeof root.resizeByPixels);
      for (const w of workspace.windowList()) {
        console.log("[ktiler probe] caption=" + w.caption + " minSize=" + JSON.stringify(w.minSize)
          + " width=" + (w.minSize && w.minSize.width) + " maxSize=" + JSON.stringify(w.maxSize));
      }
    } else if (action.type !== "snapshot") ktiler.perform(action);
    callDBus("org.ktiler.Test", "/Test", "org.ktiler.Test", "report", JSON.stringify({
      id: message.id, state: ktiler.getEffectiveState(), windows: ktiler.inspect(),
      diagnostics: ktiler.diagnostics(), cursor: { x: workspace.cursorPos.x, y: workspace.cursorPos.y }
    }));
  } catch (error) {
    callDBus("org.ktiler.Test", "/Test", "org.ktiler.Test", "report", JSON.stringify({ id: message.id, error: String(error.stack || error) }));
  }
}));
testTimer.start();
`;
  const script = path.join(directory, "test-script.js");
  await writeFile(script, built.bundle + footer);
  const loadTestScript = async () => {
    const id = await dbus("org.kde.KWin", "/Scripting", "loadScript", script, "ktiler-test");
    await dbus("org.kde.KWin", `/Scripting/Script${id}`, "run");
  };
  const unloadTestScript = async () => {
    await dbus("org.kde.KWin", "/Scripting", "unloadScript", "ktiler-test");
    await waitFor(async () => await dbus("org.kde.KWin", "/Scripting", "isScriptLoaded", "ktiler-test") === "false",
      "Test script did not unload");
  };
  await loadTestScript();
  const findMaximizeTarget = (report) => report.windows.find((window) => window.caption === "ktiler Test 4");
  const managedCount = (report) => report.state.displays.reduce((count, item) => count + item.windows.length, 0);
  const coversOutput = (window, display) => {
    const { x, y, width, height } = window.geometry;
    return display.x === x && display.y === y && display.width === width && display.height === height;
  };
  const maxSettled = (report) => {
    const window = findMaximizeTarget(report);
    if (window?.maximizeMode !== 3 || managedCount(report) !== 3) return false;
    return report.state.displays.some((display) => coversOutput(window, display) && !display.windows.includes(window.id));
  };
  const normalSettled = (report) => findMaximizeTarget(report)?.maximizeMode === 0 && managedCount(report) === 4;
  let report = await settled(maxSettled);
  await dbus("org.ktiler.Test", "/Test", "maximize", "3", "false");
  report = await settled(normalSettled);
  console.log("PASS: a window already maximized at startup stays maximized and joins tiling when restored");

  const maximizeId = findMaximizeTarget(report).id;
  const source = report.state.displays.find((display) => display.windows.includes(maximizeId));
  const destination = report.state.displays.find((display) => display.id !== source.id);
  const goingRight = destination.x > source.x;
  const outbound = moveKeys(goingRight);
  const inbound = moveKeys(!goingRight);
  await request({ type: "select-window", id: maximizeId });
  await request({ type: "toggle-maximize" });
  report = await settled(maxSettled);
  assert.equal(findMaximizeTarget(report).active, true);
  const tilingWhileMaximized = report.state;
  await keys(outbound);
  const onDestination = (report) => maxSettled(report) && coversOutput(findMaximizeTarget(report), destination);
  report = await settled(onDestination);
  assert.deepEqual(report.state, tilingWhileMaximized, "a move while maximized changed the tiled layout");
  assert.equal(findMaximizeTarget(report).active, true);
  assert.deepEqual(osdMessages, [], "a successful move should stay quiet");

  await keys(outbound);
  await waitFor(() => osdMessages.length, "No Plasma OSD at the outer monitor edge");
  assert.deepEqual(osdMessages.splice(0), [`ktiler ktiler: no monitor to the ${goingRight ? "right" : "left"}.`]);
  report = await settled(onDestination);
  assert.deepEqual(report.state, tilingWhileMaximized);
  assert.equal(findMaximizeTarget(report).active, true);

  await request({ type: "toggle-maximize" });
  report = await settled(normalSettled);
  assert.equal(findMaximizeTarget(report).active, true);
  assert.equal(report.state.activeDisplayId, destination.id);
  assert.equal(report.state.displays.find((display) => display.id === destination.id).activeWindowId, maximizeId);
  console.log("PASS: Alt+Shift+A/D moves a maximized window, shows feedback at the edge, and restores into tiling on the destination");

  const verticalMaximize = { type: "toggle-maximize", vertical: true };
  const verticalOn = (report, display) => {
    const window = findMaximizeTarget(report);
    const { x, y, width, height } = window.geometry;
    return window.maximizeMode === 1 && managedCount(report) === 3 && !report.state.displays.some((item) => item.windows.includes(window.id))
      && x + width / 2 >= display.x && x + width / 2 < display.x + display.width && y === display.y && height === display.height;
  };
  await request(verticalMaximize);
  await settled((report) => verticalOn(report, destination));
  await keys(inbound);
  await settled((report) => verticalOn(report, source));
  await request(verticalMaximize);
  report = await settled(normalSettled);
  assert.equal(report.state.activeDisplayId, source.id);
  assert.ok(report.state.displays.find((display) => display.id === source.id).windows.includes(maximizeId));
  console.log("PASS: moving a vertically maximized window preserves its maximize mode and returns it to tiling on restore");

  assert.equal(report.windows.filter((window) => window.caption.startsWith("ktiler Test")).length, 4);
  assert.equal(report.state.displays.length, 2);
  await request({ type: "native-probe" });
  console.log("PASS: package runs in KWin's real QJSEngine; four real Wayland windows fill their output");

  // Start with a 50/50 split on a live output; a tall Wayland client needs an
  // uneven split, not a different layout. Place it in the last slot of five.
  const crowdedReady = (report) => report.state.displays.some((item) => item.windows.length === 5);
  await dbus("org.ktiler.Test", "/Test", "createConstrainedWindow", "300", "520");
  report = await settled(crowdedReady);
  const tall = report.windows.find((window) => window.caption === "ktiler Test 5");
  let crowded = report.state.displays.find((item) => item.windows.length === 5);
  assert.equal(crowded.mode, "binary");
  assert.ok(tall.geometry.height >= 520 && tall.geometry.height < 800);
  await request({ type: "select-window", id: tall.id });
  await keys(moveKeys(true)); // Move the tall window right, then back into the split.
  await settled((report) => report.state.displays.some((item) => item.id !== crowded.id && item.windows.includes(tall.id)));
  await keys(moveKeys(false));
  report = await settled(crowdedReady);
  const returned = report.state.displays.find((item) => item.id === crowded.id);
  assert.equal(returned.mode, "binary");
  assert.ok(returned.windows.includes(tall.id));
  assert.equal(report.windows.find((window) => window.id === tall.id).geometry.height, tall.geometry.height);
  assert.equal(kwinLog.includes("would not accept its new size"), false);
  console.log("PASS: opening and transferring a real Wayland window get an uneven split without changing layout");
  await dbus("org.ktiler.Test", "/Test", "closeWindow", "4");
  await delay(150);
  await settled();

  // A window whose minimum size cannot fit even unequal columns must recover,
  // and default diagnostics must not name the window.
  await dbus("org.ktiler.Test", "/Test", "createConstrainedWindow", "850", "200");
  report = await settled(crowdedReady);
  assert.equal(report.windows.filter((window) => window.caption.startsWith("ktiler Test")).length, 5);
  await keys(layoutKeys.columns); // The five minimums total more than 1280px.
  report = await settled();
  crowded = report.state.displays.find((item) => item.windows.length === 5);
  assert.equal(crowded.mode, "binary", "did not fall back to binary for unsatisfiable columns");
  assert.ok(kwinLog.includes("switched from columns to binary"), "no automatic fallback diagnostic in the KWin log");
  assert.ok(!kwinLog.includes('"ktiler Test'), "window caption leaked into default KWin log");
  console.log("PASS: unsatisfiable layout falls back to binary automatically, without logging captions");
  await dbus("org.ktiler.Test", "/Test", "closeWindow", "5");
  await settled((report) => report.state.displays.some((item) => item.windows.length === 4));
  await keys(layoutKeys.columns); // Restore columns for the subsequent resize tests.
  report = await settled();

  const display = report.state.displays.find((item) => item.windows.length === 4);
  await request({ type: "select-display", id: display.id });
  await keys(layoutKeys.binary);
  await keys([56, 43]); // Retired Alt+Backslash default.
  await keys([56, 42, 43]); // Old Alt+Pipe binding on the US layout.
  report = await settled();
  assert.equal(report.state.displays.find((item) => item.id === display.id).mode, "binary");
  await keys(layoutKeys.columns);
  report = await settled();
  assert.equal(report.state.displays.find((item) => item.id === display.id).mode, "columns");
  console.log("PASS: Alt+Shift+2 selects Columns, and the old Alt+Backslash/Alt+Pipe keys are inactive");
  const ids = report.state.displays.find((item) => item.id === display.id).windows;
  await request({ type: "select-window", id: ids[0] });
  await keys([56, 32]); // Alt+D
  await settled((report) => report.windows.find((window) => window.id === ids[1]).active);
  console.log("PASS: Alt+D focuses the neighboring tile");
  const before = report.windows.find((window) => window.id === ids[1]).geometry;
  assert.equal(await dbus("org.ktiler.Test", "/Test", "fakeInputAvailable"), "true");
  report = await request({ type: "begin-native-resize", id: ids[1] });
  assert.equal(report.diagnostics.interacting, true);
  assert.equal(report.windows.find((window) => window.id === ids[1]).resizing, true);
  await dbus("org.ktiler.Test", "/Test", "motion", String(report.cursor.x + 60), String(report.cursor.y));
  await delay(250);
  report = await settled();
  const widths = ids.map((windowId) => report.windows.find((window) => window.id === windowId).geometry.width);
  console.log(`Native resize widths: ${widths.join(", ")}`);
  assert.ok(widths[1] > before.width + 30, "Real pointer resize did not grow the selected window");
  assert.ok(Math.abs(widths[0] - before.width) <= 1, "Window on the fixed side changed");
  assert.ok(Math.abs(widths[2] - widths[3]) <= 1, "Spread compensation was not equal");
  await dbus("org.ktiler.Test", "/Test", "key", "28", "1");
  await dbus("org.ktiler.Test", "/Test", "key", "28", "0");
  await delay(200);
  console.log("PASS: real KWin interactive resizing continuously applies Spread resize without gaps");

  await keys([56, 42, 19]); // Alt+Shift+R
  report = await settled();
  let ordered = report.state.displays.find((item) => item.id === display.id).windows;
  assert.notDeepEqual(ordered, ids, "Clockwise shortcut did not rotate the windows");
  assert.deepEqual(ordered.map((windowId) => report.windows.find((window) => window.id === windowId).geometry.width), widths);
  await keys([56, 42, 18]); // Alt+Shift+E
  report = await settled();
  ordered = report.state.displays.find((item) => item.id === display.id).windows;
  assert.deepEqual(ordered, ids, "Counterclockwise shortcut did not restore the previous order");
  await request({ type: "select-window", id: ordered[ordered.length - 1] });
  await keys(moveKeys(true)); // Transfer at outer edge.
  report = await settled();
  assert.notEqual(report.state.activeDisplayId, display.id);
  assert.equal(report.state.displays.find((item) => item.id !== display.id).windows.length, 1);
  await keys(moveKeys(false)); // Transfer back from the destination.
  report = await settled();
  assert.equal(report.state.activeDisplayId, display.id);
  console.log("PASS: real rotation and cross-monitor movement shortcuts preserve coverage and focus");

  await keys(layoutKeys.horizontal);
  report = await settled();
  ordered = report.state.displays.find((item) => item.id === display.id).windows;
  const row = report.windows.find((window) => window.id === ordered[1]).geometry;
  report = await request({ type: "begin-native-resize", id: ordered[1] });
  await dbus("org.ktiler.Test", "/Test", "motion", String(report.cursor.x), String(report.cursor.y + 60));
  await delay(150);
  report = await settled();
  const heights = ordered.map((windowId) => report.windows.find((window) => window.id === windowId).geometry.height);
  // KWin's menu-initiated resize can begin with a decoration/cursor offset;
  // validate the compensation against the actual native resize request.
  const growth = heights[1] - row.height;
  assert.ok(growth > 20);
  assert.equal(heights[0], 200);
  assert.ok(Math.abs(heights[2] - (200 - growth / 2)) <= 1);
  assert.ok(Math.abs(heights[3] - (200 - growth / 2)) <= 1);
  await keys([28]);
  console.log("PASS: horizontal Spread resize works through real pointer motion");

  await request({ type: "toggle-spread" });
  await keys(layoutKeys.columns);
  report = await settled();
  ordered = report.state.displays.find((item) => item.id === display.id).windows;
  const column = report.windows.find((window) => window.id === ordered[1]).geometry;
  report = await request({ type: "begin-native-resize", id: ordered[1] });
  await dbus("org.ktiler.Test", "/Test", "motion", String(report.cursor.x + 60), String(report.cursor.y));
  await delay(150);
  report = await settled();
  const adjacentWidths = ordered.map((windowId) => report.windows.find((window) => window.id === windowId).geometry.width);
  const adjacentGrowth = adjacentWidths[1] - column.width;
  assert.ok(adjacentGrowth > 20);
  assert.deepEqual(adjacentWidths, [320, 320 + adjacentGrowth, 320 - adjacentGrowth, 320]);
  await keys([28]);
  console.log("PASS: turning Spread resize off restores adjacent-only native resizing");

  await keys(layoutKeys.binary);
  report = await settled();
  ordered = report.state.displays.find((item) => item.id === display.id).windows;
  const binaryBefore = report.windows.find((window) => window.id === ordered[0]).geometry;
  report = await request({ type: "begin-native-resize", id: ordered[0] });
  await dbus("org.ktiler.Test", "/Test", "motion", String(report.cursor.x + 60), String(report.cursor.y + 30));
  await delay(150);
  report = await settled();
  const binaryAfter = report.windows.find((window) => window.id === ordered[0]).geometry;
  assert.ok(binaryAfter.width > binaryBefore.width + 20);
  assert.ok(binaryAfter.height > binaryBefore.height + 5);
  await keys([28]);
  console.log("PASS: binary corner resizing updates both shared splits without holes or overlap");

  await dbus("org.ktiler.Test", "/Test", "minimize", "0", "true");
  await settled((report) => managedCount(report) === 3);
  // Wayland clients can't unminimize themselves by calling QWidget::showNormal().
  await request({ type: "restore-minimized", caption: "ktiler Test 1" });
  await settled((report) => managedCount(report) === 4);
  await dbus("org.ktiler.Test", "/Test", "createWindows", "1");
  await settled((report) => managedCount(report) === 5);
  await dbus("org.ktiler.Test", "/Test", "closeWindow", "6");
  await settled((report) => managedCount(report) === 4);
  console.log("PASS: minimize/restore and open/close reflow real windows");
  // Reproduce the real-desktop bug: transferring a window into a display where
  // an application refuses its new size must undo the move, never leave the
  // transferred window hidden behind the refuser.
  await keys(layoutKeys.columns); // Move from the right edge of a known layout.
  report = await settled();
  await request({ type: "select-window", id: report.state.displays.find((item) => item.windows.length === 4).windows[3] });
  await request({ type: "move", direction: "right" }); // One window to the second output.
  await settled();
  const idsBefore = new Set((await request()).windows.map((window) => window.id));
  await dbus("org.ktiler.Test", "/Test", "createWindows", "1");
  report = await settled((report) => managedCount(report) === 5);
  const stubbornInfo = report.windows.find((window) => !idsBefore.has(window.id));
  assert.ok(stubbornInfo, "stubborn test window missing");
  // The harness numbers captions from one and takes zero-based creation indices.
  const stubbornIndex = String(Number(stubbornInfo.caption.split(" ").at(-1)) - 1);
  await dbus("org.ktiler.Test", "/Test", "holdSize", stubbornIndex);
  const beforeMove = await request();
  const sourceDisplay = beforeMove.state.displays.find((item) => item.windows.length === 1);
  await request({ type: "select-window", id: sourceDisplay.windows[0] });
  await request({ type: "move", direction: "left" }); // Would shrink the stubborn window's tile.
  // The refusal fight takes ~13 reconciliation cycles; wait for the undo itself.
  await waitFor(() => kwinLog.includes("Recent layout change undone"), "Refused transfer was not rolled back", 15000);
  report = await settled();
  const afterMove = report.state.displays.find((item) => item.windows.length === 1);
  assert.ok(afterMove, "the refused transfer was not rolled back");
  assert.deepEqual(afterMove.windows, sourceDisplay.windows, "rollback restored the wrong window");
  assert.ok(kwinLog.includes("Recent layout change undone"), "no undo diagnostic in the KWin log");
  assert.ok(!kwinLog.includes('"ktiler Test'), "window caption leaked into default KWin log");
  assert.deepEqual(report.windows.find((window) => window.id === stubbornInfo.id).geometry,
    stubbornInfo.geometry, "the stubborn window was fought despite refusing");
  await waitFor(() => osdMessages.length, "KWin did not send the rollback message to the Plasma OSD");
  assert.deepEqual(osdMessages, ["ktiler Move undone: a window didn't accept its new size."]);
  console.log("PASS: a transfer the destination window refuses is rolled back automatically");
  console.log("PASS: KWin sends branded move feedback to the Plasma OSD with debug logging off");
  await dbus("org.ktiler.Test", "/Test", "closeWindow", stubbornIndex);
  report = await settled((report) => managedCount(report) === 4);

  // A cross-monitor transfer to a maximized window should turn both into tiles.
  const receiving = report.state.displays.find((display) => display.windows.length === 1);
  const sending = report.state.displays.find((display) => display.id !== receiving.id);
  const [residentId] = receiving.windows;
  const right = receiving.x > sending.x;
  const incomingTile = getTiles(sending).find((tile) => right
    ? tile.x + tile.width > 0.999999 : tile.x < 0.000001);
  const frame = (report, id) => report.windows.find((window) => window.id === id);
  await request({ type: "select-window", id: residentId });
  await request({ type: "toggle-maximize" });
  await settled((report) => managedCount(report) === 3 && frame(report, residentId).maximizeMode === 3
    && coversOutput(frame(report, residentId), receiving));
  await request({ type: "select-window", id: incomingTile.windowId });
  await keys(moveKeys(right));
  report = await settled((report) => frame(report, residentId).maximizeMode === 0
    && report.state.displays.find((display) => display.id === receiving.id).windows.length === 2);
  const arrived = frame(report, incomingTile.windowId);
  const resident = frame(report, residentId);
  const destinationTiles = report.state.displays.find((display) => display.id === receiving.id);
  assert.deepEqual(new Set(destinationTiles.windows), new Set([arrived.id, resident.id]));
  assert.equal(arrived.maximizeMode, 0);
  assert.equal(arrived.active, true);
  assert.equal(resident.active, false);
  assert.ok(!coversOutput(arrived, receiving));
  assert.ok(!coversOutput(resident, receiving));
  assert.equal(osdMessages.length, 1, "successful restore and transfer should stay quiet");
  console.log("PASS: transferring a tile restores the destination's maximized window and tiles both, with focus on the incoming tile");

  const modeOf = (report) => report.state.displays.find((item) => item.id === report.state.activeDisplayId).mode;
  await keys([125, 29, 56, 25]); // Retired pause shortcut.
  await keys([125, 29, 56, 19]); // Retired restore shortcut.
  assert.equal((await request()).diagnostics.enabled, true);
  await keys(pauseKeys);
  assert.equal((await request()).diagnostics.enabled, false);
  await keys(pauseKeys);
  await settled((snapshot) => snapshot.diagnostics.enabled);
  await unloadTestScript();
  for (const [key, value] of [["ShortcutLayoutColumns", "Ctrl+Alt+X"], ["ShortcutLayoutHorizontal", ""]]) {
    await exec("kwriteconfig6", ["--file", "kwinrc", "--group", "Script-ktiler-test", "--key", key, value]);
  }
  await dbus("org.kde.KWin", "/Scripting", "start"); // Apply reparses kwinrc before loading scripts.
  await loadTestScript();
  await settled();
  await keys(layoutKeys.columns);
  await keys(layoutKeys.horizontal);
  assert.equal(modeOf(await settled()), "binary", "Old or cleared shortcut still active after reload");
  await keys([29, 56, 45]); // Ctrl+Alt+X
  assert.equal(modeOf(await settled()), "columns", "Custom shortcut not active after reload");
  console.log("PASS: changing and clearing shortcuts in ktiler's configuration takes effect after reload");

  await unloadTestScript();
  await exec("kwriteconfig6", ["--file", "kwinrc", "--group", "Plugins", "--key", "ktilerEnabled", "true"]);
  await dbus("org.kde.KWin", "/Scripting", "start");
  const registeredNames = async () =>
    (await dbus("org.kde.kglobalaccel", "/component/kwin", "shortcutNames")).split("\n");
  const actionFor = async (key) =>
    (await dbus("org.kde.kglobalaccel", "/kglobalaccel", "action", String(key))).split("\n")[1];
  const columnsChord = 0x08000040; // Qt::AltModifier | Qt::Key_At
  const pauseChord = 0x0a00004b; // Qt::AltModifier | Qt::ShiftModifier | Qt::Key_K
  await waitFor(async () => await actionFor(columnsChord) === "ktiler-Layout-columns", "Old installed shortcuts did not start");
  assert.equal(await dbus("org.kde.KWin", "/Scripting", "isScriptLoaded", "ktiler-settings-worker"), "true");
  assert.equal(await actionFor(pauseChord), undefined, "Old worker should not bind Alt+Shift+K");
  const starts = kwinLog.split("[ktiler] Loaded.").length;
  await writeFile(built.script, built.bundle + footer);
  const manualSettings = process.env.KTILER_TEST_NO_WATCHER === "1";
  if (manualSettings) {
    await writeFile(path.join(built.worker, "SettingsWatcher.qml"), "import MissingSettingsWatcherModule\n");
  }
  await reloadKWin(built.directory, { run });
  await waitFor(() => kwinLog.split("[ktiler] Loaded.").length > starts, "Upgraded script did not start");
  assert.equal(await dbus("org.kde.KWin", "/Scripting", "isScriptLoaded", "ktiler"), "true");
  assert.equal((await planInstallation(built.directory)).packageUnchanged, true);
  console.log("PASS: dev reload upgraded a running script via Apply in private KWin");

  await waitFor(async () => await actionFor(columnsChord) === "ktiler-Layout-columns"
    && await actionFor(pauseChord) === "ktiler-Pause", "KWin is still using the old shortcut list after upgrade");
  assert.equal(await dbus("org.kde.KWin", "/Scripting", "isScriptLoaded", "ktiler-settings-worker"), "true");
  const active = count => (report) => report.state.displays.some(display => display.windows.length >= count);
  report = await settled(active(2));
  const target = report.state.displays.find(display => display.windows.length >= 2);
  const activeMode = (snapshot) => snapshot.state.displays.find(display => display.id === target.id).mode;
  await request({ type: "select-display", id: target.id });
  for (const mode of ["horizontal", "binary", "columns"]) {
    await keys(layoutKeys[mode]);
    report = await settled((snapshot) => activeMode(snapshot) === mode);
  }
  console.log("PASS: installed KWin script switches layouts with the three default number shortcuts");
  const beforePause = report.windows.map(({ id, geometry }) => ({ id, geometry }));
  osdMessages.length = 0;
  await keys(pauseKeys);
  assert.equal((await request()).diagnostics.enabled, false);
  await waitFor(() => osdMessages.length, "No Plasma OSD when pausing tiling");
  assert.deepEqual(osdMessages.splice(0), ["ktiler ktiler paused"]);
  await keys(layoutKeys.binary);
  const paused = await request();
  assert.equal(activeMode(paused), "columns", "Layout shortcuts should not apply while paused");
  assert.deepEqual(paused.windows.map(({ id, geometry }) => ({ id, geometry })), beforePause);

  // Start the companion after pausing to exercise the initial state request.
  const trayBin = path.join(directory, "tray-bin");
  const settingsOpened = path.join(directory, "tray-opened-settings");
  await mkdir(trayBin);
  await writeFile(path.join(trayBin, "kcmshell6"),
    '#!/bin/sh\nprintf "%s\\n" "$@" > "$KTILER_TEST_TRAY_SETTINGS"\n', { mode: 0o700 });
  tray = spawn("python3", [fileURLToPath(new URL("./kwin-tray.py", import.meta.url))], {
    stdio: ["ignore", "ignore", "pipe"],
    env: { ...process.env, PATH: `${trayBin}:${process.env.PATH}`, KTILER_TEST_TRAY_SETTINGS: settingsOpened },
  });
  tray.stderr.on("data", (chunk) => { kwinLog += `[tray] ${chunk}`; });
  const trayService = "org.ktiler.Tray";
  const trayItem = "org.kde.StatusNotifierItem";
  const trayProperty = async (name) => JSON.parse((await exec("busctl", [
    "--user", "--json=short", "get-property", trayService, "/StatusNotifierItem", trayItem, name,
  ])).stdout).data;
  const trayStatus = async (text) => waitFor(async () => (await trayProperty("ToolTip"))[3].includes(text),
    `The tray did not report: ${text}`);
  const trayClick = () => dbus(trayService, "/StatusNotifierItem", `${trayItem}.Activate`, "0", "0");
  await waitFor(() => trayItems.length, "The tray item did not register with Plasma's watcher");
  assert.match(trayItems[0], /^:\d+\.\d+\/StatusNotifierItem$/);
  await trayStatus("Tiling is paused");
  const pausedIcon = await trayProperty("IconPixmap");

  await keys(pauseKeys);
  report = await settled((snapshot) => snapshot.diagnostics.enabled);
  await waitFor(() => osdMessages.length, "No Plasma OSD when resuming tiling");
  assert.deepEqual(osdMessages.splice(0), ["ktiler ktiler resumed"]);
  console.log("PASS: Alt+Shift+K pauses without moving windows, resumes tiling, and sends both OSD messages");
  await trayStatus("Tiling is on");
  assert.notDeepEqual(await trayProperty("IconPixmap"), pausedIcon, "The tray icon must change with tiling state");
  await assert.rejects(dbus(trayService, "/org/ktiler/Tray", `${trayService}.SetTilingEnabled`, "false"),
    (error) => /AccessDenied|Expected KWin/.test(`${error.stdout}${error.stderr}`));
  await trayClick();
  await trayStatus("Tiling is paused");
  assert.equal((await request()).diagnostics.enabled, false);
  await trayClick();
  await trayStatus("Tiling is on");
  assert.equal((await request()).diagnostics.enabled, true);
  console.log("PASS: the Plasma tray item reads existing state, follows the shortcut, and toggles tiling on click");
  const stockDialog = process.env.KTILER_TEST_STOCK_DIALOG === "1";
  const saveSetting = async (key, value, action = "apply") => {
    if (stockDialog) {
      await exec(path.join(directory, "build/stock-kcm"), [action, key, value], {
        env: { ...process.env, QT_QPA_PLATFORM: "offscreen", QT_QPA_PLATFORMTHEME: "kde" },
      });
    } else {
      await exec("kwriteconfig6", ["--file", "kwinrc", "--group", "Script-ktiler", "--key", key, value]);
    }
  };
  const resizeId = report.state.displays.find(display => display.id === target.id).windows[0];
  const widthsBefore = report.windows.map(({ geometry }) => geometry.width);
  const resizing = await request({ type: "begin-native-resize", id: resizeId });
  await dbus("org.ktiler.Test", "/Test", "motion", String(resizing.cursor.x + 50), String(resizing.cursor.y));
  await delay(250);
  await keys([28]); // Enter ends the native resize.
  report = await settled();
  assert.notDeepEqual(report.windows.map(({ geometry }) => geometry.width), widthsBefore);
  const savedGeometry = report.windows.map(({ id, geometry }) => ({ id, geometry }));
  const savedState = report.state;
  const invokeReload = () => dbus("org.kde.kglobalaccel", "/component/kwin", "invokeShortcut", "ktiler-internal-reload");

  await saveSetting("WindowGap", "7");
  if (manualSettings) await invokeReload();
  await waitFor(async () => {
    const snapshot = await request();
    const columns = snapshot.state.displays.find(display => display.id === target.id);
    const frames = columns.windows.map(id => frame(snapshot, id).geometry);
    return columns.gap === 7 && frames.length >= 2 && frames[0].x === columns.x
      && frames.at(-1).x + frames.at(-1).width === columns.x + columns.width
      && frames.every(({ x, y, height }, i) => y === columns.y && height === columns.height
        && (!i || x === frames[i - 1].x + frames[i - 1].width + 7));
  }, "Saving the window gap did not space the columns exactly 7px apart");
  const checkEdges = async (key, value, edge, seam) => {
    await saveSetting(key, value);
    if (manualSettings) await invokeReload();
    await waitFor(async () => {
      const snapshot = await request();
      const [first, second] = [...snapshot.state.displays].sort((a, b) => a.x - b.x);
      const frames = display => display.windows.map(id => frame(snapshot, id).geometry);
      const left = frames(first);
      const right = frames(second);
      const columns = frames(first.id === target.id ? first : second);
      const start = group => Math.min(...group.map(f => f.x));
      const end = group => Math.max(...group.map(f => f.x + f.width));
      return start(left) === first.x + edge && end(right) === second.x + second.width - edge
        && start(right) - end(left) === seam
        && columns.every(({ x, y, height }, i) => y === target.y + edge && height === target.height - 2 * edge
          && (!i || x === columns[i - 1].x + columns[i - 1].width + 7));
    }, `Expected ${edge}px outer edges and ${seam}px between displays after changing ${key}`);
  };
  await checkEdges("DisplayEdgeGap", "8", 8, 16);
  await checkEdges("DoubleDisplayGap", "false", 8, 8);
  await checkEdges("DisplayEdgeGap", "7", 7, 7);
  await checkEdges("DoubleDisplayGap", "true", 7, 14);
  await checkEdges("DisplayEdgeGap", "0", 0, 0);
  console.log("PASS: live display edge gaps double or split across two Wayland outputs independently of window gaps");
  await saveSetting("WindowGap", "0");
  if (manualSettings) await invokeReload();
  const resetGap = await settled(snapshot => snapshot.state.displays.every(display => display.gap === 0));
  assert.deepEqual(resetGap.state, savedState);
  assert.deepEqual(resetGap.windows.map(({ id, geometry }) => ({ id, geometry })), savedGeometry);
  console.log("PASS: a live 7px window gap leaves screen edges flush, and resetting it restores the custom split");

  await saveSetting("ShortcutLayoutHorizontal", "", "ok");
  if (manualSettings) {
    await waitFor(() => kwinLog.includes("Automatic settings detection unavailable"), "Missing watcher did not report its fallback");
    await delay(500);
    assert.ok((await registeredNames()).includes("ktiler-Layout-horizontal"), "No watcher should mean no automatic rebind");
    await invokeReload();
  }
  await waitFor(async () => !(await registeredNames()).includes("ktiler-Layout-horizontal"), "Cleared shortcut was not released");
  await keys(layoutKeys.horizontal);
  assert.equal(activeMode(await settled()), "columns", "Cleared shortcut still works");

  for (const [key, code] of [["Ctrl+Alt+J", 36], ["Ctrl+Alt+Y", 21], ["Ctrl+Alt+\\", 43]]) {
    await saveSetting("ShortcutLayoutColumns", key);
    if (manualSettings) await invokeReload();
    await waitFor(async () => {
      const shortcuts = await readFile(path.join(directory, "config/kglobalshortcutsrc"), "utf8");
      return shortcuts.includes(`ktiler-Layout-columns=${key.replaceAll("\\", "\\\\\\\\")},`);
    }, `KWin did not save the new Columns shortcut ${key}`);
    // Selecting the existing mode with the new key must leave its custom split alone.
    await keys([29, 56, code]);
    assert.deepEqual((await settled()).state, savedState);
  }
  if (stockDialog) {
    await saveSetting("ShortcutLayoutColumns", "Alt+Q", "cancel");
    assert.equal(await dbus("org.kde.KWin", "/Scripting", "isScriptLoaded", "ktiler"), "true");
    const config = await readFile(path.join(directory, "config/kwinrc"), "utf8");
    assert.ok(!config.includes("ShortcutLayoutColumns=Alt+Q"), "Cancel wrote the edited shortcut");
    console.log("PASS: the stock KDE dialog's Apply and OK save settings, while Cancel leaves them alone");
  }
  assert.deepEqual((await settled()).windows.map(({ id, geometry }) => ({ id, geometry })), savedGeometry);
  await keys(layoutKeys.binary);
  assert.equal(activeMode(await settled()), "binary");
  await keys(layoutKeys.columns);
  await keys([29, 56, 36]);
  await keys([29, 56, 21]);
  assert.equal(activeMode(await settled()), "binary", "Superseded shortcuts still work");
  await keys([29, 56, 43]);
  assert.equal(activeMode(await settled()), "columns", "New backslash shortcut did not work");
  const beforeGeneral = await settled();
  await saveSetting("SpreadResize", "false");
  if (manualSettings) await invokeReload();
  const afterGeneral = await settled(snapshot => !snapshot.state.spreadResize);
  assert.deepEqual(afterGeneral.state, { ...beforeGeneral.state, spreadResize: false });
  assert.deepEqual(afterGeneral.windows, beforeGeneral.windows);
  assert.equal(kwinLog.split("[ktiler] Loaded.").length, starts + 1, "Saving settings restarted the tiler");
  console.log(`PASS: ${manualSettings ? "manual fallback" : "automatic apply"} updates shortcuts and settings in place and preserves the layout`);

  await exec("kwriteconfig6", ["--file", "kwinrc", "--group", "Plugins", "--key", "ktilerEnabled", "false"]);
  await dbus("org.kde.KWin", "/Scripting", "start");
  await waitFor(async () => await dbus("org.kde.KWin", "/Scripting", "isScriptLoaded", "ktiler-settings-worker") === "false",
    "The settings worker survived disabling ktiler");
  await trayStatus("KWin script is disabled");
  assert.equal(await trayProperty("Status"), "Active", "The tray icon should stay visible when disabled");
  assert.notDeepEqual(await trayProperty("IconPixmap"), pausedIcon, "Disabled and paused must have distinct icons");
  await trayClick();
  await waitFor(async () => (await readFile(settingsOpened, "utf8")).trim() === "kcm_kwin_scripts",
    "Clicking the disabled icon did not open KWin Scripts");
  assert.equal(await dbus("org.kde.KWin", "/Scripting", "isScriptLoaded", "ktiler"), "false");
  console.log("PASS: disabling ktiler greys out the tray icon; clicking opens KWin Scripts without re-enabling");

  const release = await buildKWinRelease(path.join(directory, "web-release"));
  const installerSource = await readFile(release.installer, "utf8");
  const setup = installerSource.match(/<<'KTILER_SETUP'\n([\s\S]*?)\nKTILER_SETUP\n/)?.[1];
  assert.ok(setup, "The installer does not contain its setup helper");
  const setupScript = path.join(directory, "installer-setup.py");
  const setupBackup = path.join(directory, "setup-backup");
  await writeFile(setupScript, setup);
  await mkdir(setupBackup);
  const installedMetadata = path.join(process.env.XDG_DATA_HOME, "kwin/scripts/ktiler/metadata.json");
  const installedPlugin = JSON.parse(await readFile(installedMetadata, "utf8"));
  const releaseVersion = installedPlugin.KPlugin.Version;
  installedPlugin.KPlugin.Version = "0.1.60";
  await writeFile(installedMetadata, JSON.stringify(installedPlugin));
  const accel = ["org.kde.kglobalaccel", "/kglobalaccel", "org.kde.KGlobalAccel"];
  const closeAction = ["kwin|default", "Window Close", "KWin", "Close Window"];
  const closeShortcut = 0x09000033; // Alt+F4
  const alternateSequence = [0x0c000059, 0x0c000055, 0, 0]; // Ctrl+Alt+Y, Ctrl+Alt+U
  const bus = (method, signature, ...args) => run("busctl", [
    "--user", "--json=short", "call", ...accel, method, signature, ...args.map(String),
  ]);
  bus("unregister", "ss", "kwin", "ktiler-Pause");
  bus("setForeignShortcutKeys", "asa(ai)", 4, ...closeAction, 3,
    4, pauseChord, 0, 0, 0, 4, closeShortcut, 0, 0, 0, 4, ...alternateSequence);
  const getCloseKeys = () => JSON.parse(bus("shortcutKeys", "as", 4, ...closeAction)).data[0].map(([keys]) => keys);
  assert.ok(getCloseKeys().some(([key]) => key === pauseChord), "Could not seed a real shortcut conflict");
  const answers = JSON.stringify([["[U] Unbind", "u"], ["Gap between windows in pixels [0]:", "9"],
    ["Display edge gap in pixels [0]:", "8"], ["Double gap between adjacent displays? [Y/n]", "n"],
    ["Open ktiler Settings to change shortcuts now?", ""]]);
  const { stdout: setupOutput } = await exec("python3", [
    fileURLToPath(new URL("../test/native/installer-pty.py", import.meta.url)), answers,
    "python3", "-u", setupScript, setupBackup,
  ], { timeout: 30000 });
  assert.match(setupOutput, /✓ ktiler is installed and enabled/);
  assert.match(setupOutput, /Alt\+Shift\+K[^\r\n]*KWin: Close Window/);
  await waitFor(async () => (await request()).state.displays.every(({ gap, insets }) =>
    gap === 9 && insets.top === 8 && insets.left + insets.right === 12),
    "KWin did not load the gap settings chosen during setup");
  assert.deepEqual(new Set(getCloseKeys().map((sequence) => JSON.stringify(sequence))),
    new Set([[closeShortcut, 0, 0, 0], alternateSequence].map((sequence) => JSON.stringify(sequence))));
  assert.equal(await actionFor(pauseChord), "ktiler-Pause");
  await trayStatus("Tiling is on");
  await keys(pauseKeys);
  assert.equal((await request()).diagnostics.enabled, false);
  await keys(pauseKeys);
  assert.equal((await request()).diagnostics.enabled, true);
  console.log("PASS: installer unbinds one real KWin shortcut, preserves the action's alternate sequence, and enables ktiler");

  const scriptStatus = () => dbus("org.kde.KWin", "/Scripting", "isScriptLoaded", "ktiler");
  const transport = path.join(directory, "web-transport");
  await mkdir(transport);
  await writeFile(path.join(transport, "curl"), `#!/bin/sh
while [ "$1" != -o ]; do shift; done
cp -- "$KTILER_TEST_DOWNLOAD" "$2"
`, { mode: 0o700 });
  // Only KWin runs in the isolated display; there is no Plasma shell.
  await writeFile(path.join(transport, "plasmashell"), "#!/bin/sh\nprintf 'plasmashell 6.6.6\\n'\n", { mode: 0o700 });
  const webInstall = steps => exec("python3", [
    fileURLToPath(new URL("../test/native/installer-pty.py", import.meta.url)),
    JSON.stringify(steps), "sh", "-c", 'cat "$1" | sh', "installer-pipe", release.installer,
  ], { timeout: 30000, env: {
    ...process.env, PATH: `${transport}:${process.env.PATH}`, KTILER_TEST_DOWNLOAD: release.brandedArchive,
    XDG_CURRENT_DESKTOP: "KDE", XDG_SESSION_TYPE: "wayland", QT_QPA_PLATFORM: "offscreen", COLUMNS: "80",
  } });
  const upgradePrompt = `Temporarily disable it and upgrade to ${releaseVersion}? [Y/n]`;
  const gapPrompt = "Gap between windows in pixels [9]:";
  await assert.rejects(webInstall([[upgradePrompt, "y"], [gapPrompt, "\x03"]]),
    error => /Restored the previous ktiler installation and re-enabled it/.test(error.stdout));
  await waitFor(async () => await actionFor(pauseChord) === "ktiler-Pause", "Rollback did not restore the shortcut");
  assert.equal((await request()).diagnostics.enabled, true, "Rollback should reload the old controller with the test bridge");
  const { stdout: upgraded } = await webInstall([[upgradePrompt, ""], [gapPrompt, "7"],
    ["Display edge gap in pixels [8]:", ""], ["Double gap between adjacent displays? [y/N]", ""],
    ["Open ktiler Settings", ""]]);
  assert.match(upgraded, /Temporarily disabled ktiler[\s\S]*✓ ktiler is installed and enabled/);
  assert.equal(await scriptStatus(), "true");
  assert.equal(JSON.parse(await readFile(installedMetadata, "utf8")).KPlugin.Version, releaseVersion);
  assert.equal(run("kreadconfig6", ["--file", "kwinrc", "--group", "Script-ktiler", "--key", "WindowGap"]), "7");
  assert.equal(run("kreadconfig6", ["--file", "kwinrc", "--group", "Script-ktiler", "--key", "DisplayEdgeGap"]), "8");
  assert.equal(run("kreadconfig6", ["--file", "kwinrc", "--group", "Script-ktiler", "--key", "DoubleDisplayGap"]), "false");
  assert.equal(await actionFor(pauseChord), "ktiler-Pause");
  await trayStatus("Tiling is on");
  console.log("PASS: the piped installer rolls back an interrupted upgrade and upgrades a running KWin script after approval");

  // Reproduce installing again after removal while the old enable flag is
  // still set. Use the actual shell wizard, package manager, and live KDE bus.
  await exec("kwriteconfig6", ["--file", "kwinrc", "--group", "Plugins", "--key", "ktilerEnabled", "false"]);
  await dbus("org.kde.KWin", "/Scripting", "start");
  await waitFor(async () => await scriptStatus() === "false", "Could not unload ktiler before testing removal");
  await exec("kpackagetool6", ["--type=KWin/Script", "--remove", "ktiler"]);
  await exec("kwriteconfig6", ["--file", "kwinrc", "--group", "Plugins", "--key", "ktilerEnabled", "true"]);
  await dbus("org.kde.KWin", "/Scripting", "start");
  assert.equal(await scriptStatus(), "false", "The package should be removed even though it is still enabled");
  bus("unregister", "ss", "kwin", "ktiler-Pause");
  bus("setForeignShortcutKeys", "asa(ai)", 4, ...closeAction, 2,
    4, pauseChord, 0, 0, 0, 4, closeShortcut, 0, 0, 0);
  assert.ok(getCloseKeys().some(([key]) => key === pauseChord));
  const previousTrayCount = trayItems.length;
  const { stdout: reinstall } = await webInstall([["[U] Unbind", "e"]]);
  assert.match(reinstall, /Cleared the enable setting[\s\S]*KWin: Close Window[\s\S]*SETUP NOT FINISHED/);
  assert.match(reinstall, /Installed the ktiler system tray toggle/);
  await waitFor(() => trayItems.length > previousTrayCount, "The installer did not launch the installed tray companion");
  await trayStatus("KWin script is disabled");
  assert.equal(await scriptStatus(), "false", "ktiler loaded despite exiting the wizard");
  assert.equal(await actionFor(pauseChord), "Window Close", "exit should not change the existing binding");
  console.log("PASS: the shell wizard audits shortcuts before KWin can enable a reinstalled copy");
} catch (error) {
  console.error(error);
  console.error(kwinLog);
  process.exitCode = 1;
} finally {
  await writeFile(path.join(directory, "kwin.log"), kwinLog);
  harness?.kill("SIGTERM");
  tray?.kill("SIGTERM");
  kwin.kill("SIGTERM");
}
