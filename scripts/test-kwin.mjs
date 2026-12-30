import { mkdtemp, mkdir, writeFile, chmod, symlink } from "node:fs/promises";
import { execFileSync, spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";

const release = process.argv[2];
if (process.argv.length > 3 || (release !== undefined && !["installer", "direct"].includes(release))) {
  throw new Error("Usage: node scripts/test-kwin.mjs [installer|direct]");
}
const root = fileURLToPath(new URL("../", import.meta.url));
const temporary = await mkdtemp(path.resolve(tmpdir(), "ktiler-native-test-"));
for (const name of ["runtime", "config", "data", "cache", "state", "home"]) {
  await mkdir(path.join(temporary, name));
}
await chmod(path.join(temporary, "runtime"), 0o700);
if (process.env.KTILER_TEST_BIN) {
  await symlink(path.join(process.env.KTILER_TEST_BIN, "harness"), path.join(temporary, "harness"));
} else {
  const libexec = execFileSync("pkg-config", ["--variable=libexecdir", "Qt6Core"], { encoding: "utf8" }).trim();
  const flags = execFileSync("pkg-config", ["--cflags", "--libs", "Qt6Widgets", "Qt6DBus", "wayland-client"], { encoding: "utf8" }).trim().split(/\s+/);
  execFileSync(path.join(libexec, "moc"), [path.join(root, "test/native/harness.cpp"), "-o", path.join(temporary, "harness.moc")]);
  execFileSync("g++", ["-std=c++17", "-fPIC", `-I${temporary}`, path.join(root, "test/native/harness.cpp"), "-o", path.join(temporary, "harness"), ...flags]);
}
if (!release && process.env.KTILER_TEST_STOCK_DIALOG === "1") {
  const build = path.join(temporary, "build");
  execFileSync("cmake", ["-S", path.join(root, "test/native"), "-B", build, "-DKTILER_TEST_KCM=ON"], { stdio: "inherit" });
  execFileSync("cmake", ["--build", build, "--target", "stock-kcm"], { stdio: "inherit" });
}
await writeFile(path.join(temporary, "config/kwinrc"),
  "[Plugins]\nplasmazonesEnabled=false\nkwin_effect_plasmazonesEnabled=false\n"
  + "[org.kde.kdecoration3]\nlibrary=org.kde.breeze\n"
  + (release ? "" : "[Script-ktiler-test]\nRegisterShortcuts=true\n"));
if (!release) {
  await writeFile(path.join(temporary, "config/kglobalshortcutsrc"),
    "[kwin]\nktiler-Layout-columns=Alt+|,none,ktiler: columns layout\nktiler-Monitor-1=Alt+1,none,ktiler: Activate monitor 1\n"
    + "ktiler-Pause=Meta+Ctrl+Alt+P,none,ktiler: Pause / resume tiling\n"
    + "ktiler-Restore=Meta+Ctrl+Alt+R,none,ktiler: Restore original geometry and pause\n");
}
const environment = {
  ...process.env, HOME: path.join(temporary, "home"), KTILER_ISOLATED: "1", KTILER_TEST_ROOT: temporary,
  XDG_RUNTIME_DIR: path.join(temporary, "runtime"),
  XDG_CONFIG_HOME: path.join(temporary, "config"), XDG_DATA_HOME: path.join(temporary, "data"),
  XDG_CACHE_HOME: path.join(temporary, "cache"), XDG_STATE_HOME: path.join(temporary, "state"),
  XDG_CONFIG_DIRS: path.join(temporary, "config"),
  QT_QPA_PLATFORMTHEME: "", QT_STYLE_OVERRIDE: "Fusion", QT_NO_XDG_DESKTOP_PORTAL: "1",
  XDG_CURRENT_DESKTOP: "", XKB_DEFAULT_LAYOUT: "us", XKB_DEFAULT_VARIANT: "",
};
delete environment.DBUS_SESSION_BUS_ADDRESS;
delete environment.KWIN_WAYLAND_NO_PERMISSION_CHECKS;
delete environment.DISPLAY;
delete environment.WAYLAND_DISPLAY;
console.log(`Private KWin test directory: ${temporary}`);
const session = release ? ["scripts/release-session.mjs", release] : ["scripts/nested-session.mjs"];
const child = spawn("dbus-run-session", ["--", process.execPath, ...session], {
  cwd: root,
  env: environment, stdio: "inherit",
});
child.on("exit", (code) => { process.exitCode = code ?? 1; });
