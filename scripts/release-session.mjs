// Run only through test-kwin.mjs, once per install path. Never rebuild dist here.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { dbus, directory, exec, startKWin, waitFor } from "./private-kwin.mjs";

const mode = process.argv[2];
assert.ok(["direct", "installer"].includes(mode));
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const scripting = (...args) => dbus("org.kde.KWin", "/Scripting", ...args);
const loaded = () => scripting("isScriptLoaded", "ktiler");
const enabled = async () => (await exec("kreadconfig6", [
  "--file", "kwinrc", "--group", "Plugins", "--key", "ktilerEnabled", "--default", "false",
])).stdout.trim();

if (mode === "direct") {
  // This package is disabled by default. Simulate starting a new session
  // after Import from File, then explicitly enabling it in KWin Scripts.
  await exec("kpackagetool6", ["--type=KWin/Script", "--install", path.resolve("dist/ktiler.kwinscript")]);
}

const kwin = startKWin();
let log = "";
kwin.stdout.on("data", (chunk) => { log += chunk; });
kwin.stderr.on("data", (chunk) => { log += chunk; });
let client;
try {
  await waitFor(async () => (await loaded()) === "false", "Expected a clean KWin session");
  assert.equal(await enabled(), "false");
  const env = {
    ...process.env, WAYLAND_DISPLAY: "ktiler-test", QT_QPA_PLATFORM: "wayland",
    XDG_CURRENT_DESKTOP: "KDE", XDG_SESSION_TYPE: "wayland", COLUMNS: "80", KTILER_LANG: "en",
  };
  await exec("dbus-update-activation-environment", [
    "WAYLAND_DISPLAY", "QT_QPA_PLATFORM", "XDG_SESSION_TYPE", "XDG_CURRENT_DESKTOP",
  ], { env });
  console.log((await exec("plasmashell", ["--version"], { env })).stdout.trim());
  if (mode === "installer") {
    // Start immediately to exercise package discovery during KWin startup.
    // Only the transport is local. Use the real version client and session bus.
    const steps = [["Gap between windows in pixels [0]:", ""],
      ["Display edge gap in pixels [0]:", ""], ["Open ktiler Settings", ""]];
    const { stdout } = await exec("python3", [
      "test/native/installer-pty.py", JSON.stringify(steps), "sh", "dist/install.sh", "--local",
    ], { env, timeout: 50000 });
    assert.match(stdout, /ktiler is installed and enabled/, stdout);
    assert.match(stdout, /Installed the ktiler system tray toggle/, stdout);
  } else {
    await exec("kwriteconfig6", ["--file", "kwinrc", "--group", "Plugins", "--key", "ktilerEnabled", "--type", "bool", "true"]);
    await scripting("start");
  }
  const installed = path.join(process.env.XDG_DATA_HOME, "kwin/scripts/ktiler/metadata.json");
  const { KPlugin } = JSON.parse(await readFile(installed, "utf8"));
  assert.equal(KPlugin.Version, version);
  assert.equal(KPlugin.Icon, mode === "direct" ? "preferences-desktop-virtual" : "ktiler");
  assert.equal(await enabled(), "true");
  await waitFor(async () => (await loaded()) === "true", "KWin did not load the installed package");

  client = spawn(path.join(directory, "harness"), [], { env, stdio: ["ignore", "pipe", "inherit"] });
  let output = "";
  client.stdout.on("data", (chunk) => { output += chunk; });
  await waitFor(() => output.includes("HARNESS_READY"), "Qt client failed to start");
  await dbus("org.ktiler.Test", "/Test", "createWindows", "2");

  // Observe actual frames from a separate script. No test code is added to
  // either archive. Allow for fractional KWin geometry on newer Qt versions.
  const probe = path.join(directory, "frames.js");
  await writeFile(probe, `
const timer = new QTimer();
timer.interval = 100;
timer.timeout.connect(() => {
  const windows = workspace.windowList().filter(w => w.caption.startsWith("ktiler Test "));
  if (windows.length !== 2) return;
  const frames = windows.map(w => {
    const f = w.frameGeometry;
    return [f.x, f.y, f.width, f.height];
  }).sort((a, b) => a[0] - b[0]);
  console.log("[release frames] " + JSON.stringify(frames));
});
timer.start();
`);
  const id = await scripting("loadScript", probe, "ktiler-frames");
  await dbus("org.kde.KWin", `/Scripting/Script${id}`, "run");
  const expected = [0, 0, 640, 800, 640, 0, 640, 800];
  await waitFor(() => {
    const samples = [...log.matchAll(/\[release frames\] (\[.+\])\n/g)];
    return samples.length >= 2 && samples.slice(-2).every(([, sample]) => {
      const frames = JSON.parse(sample).flat();
      return expected.every((value, i) => Math.abs(frames[i] - value) < 0.1);
    });
  }, "The two Qt windows did not settle into equal halves of the 1280×800 output");
  console.log(`PASS: ${mode} installed ktiler ${version}, enabled it and tiled two Qt Wayland windows`);
} catch (error) {
  console.error(log);
  throw error;
} finally {
  client?.kill();
  kwin.kill();
  await writeFile(path.join(directory, "kwin.log"), log);
}
