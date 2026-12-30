import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

if (process.env.KTILER_ISOLATED !== "1" || !process.env.KTILER_TEST_ROOT
  || !process.env.DBUS_SESSION_BUS_ADDRESS
  || ["HOME", "XDG_RUNTIME_DIR", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME"]
    .some((name) => !process.env[name]?.startsWith(`${process.env.KTILER_TEST_ROOT}/`))) {
  throw new Error("Refusing to test on the desktop session");
}
export const directory = process.env.KTILER_TEST_ROOT;
export const exec = promisify(execFile);
export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const dbus = async (service, object, ...args) =>
  (await exec("qdbus6", [service, object, ...args], { timeout: 4000 })).stdout.trim();

export async function waitFor(callback, message, timeout = 12000) {
  const until = Date.now() + timeout;
  let last;
  while (Date.now() < until) {
    try { const value = await callback(); if (value) return value; } catch (error) { last = error; }
    await delay(50);
  }
  throw new Error(`${message}${last ? `: ${last.message}` : ""}`);
}

export function startKWin({ outputs = 1, height = 800, input = false } = {}) {
  // Both suites read KWin's script output from its pipes. Qt builds with
  // journald support can otherwise send the diagnostics outside the test.
  const env = {
    ...process.env, QT_FORCE_STDERR_LOGGING: "1",
    QT_LOGGING_RULES: "kwin_scripting.debug=true;js.debug=true",
  };
  // Only the native input suite needs the private testing protocol.
  if (input) env.KWIN_WAYLAND_NO_PERMISSION_CHECKS = "1";
  return spawn("kwin_wayland", [
    "--virtual", "--no-lockscreen", "--no-kactivities",
    "--socket", "ktiler-test", "--width", "1280", "--height", String(height), "--output-count", String(outputs),
  ], {
    stdio: ["ignore", "pipe", "pipe"], env,
  });
}
