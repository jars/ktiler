"""Generated into install.sh; only the Python standard library is needed."""

import collections
import json
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import textwrap
import time
import unicodedata


WELCOME = []  # @@WELCOME@@
BINDINGS = []  # @@BINDINGS@@
SHORTCUT_GROUPS = {name: group for name, _, _, _, group in BINDINGS}
KWIN = ("org.kde.KWin", "/Scripting", "org.kde.kwin.Scripting")
EFFECTS = ("org.kde.KWin", "/Effects", "org.kde.kwin.Effects")
ACCEL = ("org.kde.kglobalaccel", "/kglobalaccel", "org.kde.KGlobalAccel")
TILERS = {
    "krohnkite": "Krohnkite",
    "polonium": "Polonium",
    "bismuth": "Bismuth",
    "grid-tiling": "Grid Tiling",
    "KLeftHandTiler": "KLeftHandTiler",
    "plasmazones": "PlasmaZones",
    "kwin_effect_plasmazones": "PlasmaZones",
}
QT_MODIFIERS = {"shift": 0x02000000, "ctrl": 0x04000000, "alt": 0x08000000,
                "meta": 0x10000000, "num": 0x20000000}
QT_KEYS = {name: 0x01000000 + offset for offset, name in enumerate(
    ["esc", "tab", "backtab", "backspace", "return", "enter", "ins", "del",
     "pause", "print", "sysreq", "clear"], 0)}
QT_KEYS.update({name: 0x01000000 + offset for offset, name in enumerate(
    ["home", "end", "left", "up", "right", "down", "pgup", "pgdown"], 0x10)})
QT_KEYS.update({"space": 32, "escape": QT_KEYS["esc"], "insert": QT_KEYS["ins"],
                "delete": QT_KEYS["del"], "pageup": QT_KEYS["pgup"], "pagedown": QT_KEYS["pgdown"],
                "menu": 0x01000055})
US_LAYOUT = {"Alt+!": "Alt+Shift+1", "Alt+@": "Alt+Shift+2", "Alt+#": "Alt+Shift+3"}


class SetupError(Exception):
    pass


def clean(text):
    return "".join(c if not unicodedata.category(c).startswith("C") else " " for c in text)


def run(*args):
    try:
        return subprocess.run(args, check=True, text=True, capture_output=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError) as error:
        raise SetupError(f"Could not complete a KDE check ({args[0]}).") from error


def bus(operation, address, method, signature="", *args, reply=True):
    request = ["busctl", "--user", "--json=short", "--timeout=4s", "--", operation, *address, method]
    if signature:
        request.extend([signature, *map(str, args)])
    result = run(*request)
    if not reply:
        return
    try:
        data = json.loads(result)["data"]
        return data if operation == "get-property" else data[0]
    except (ValueError, KeyError, IndexError, TypeError) as error:
        raise SetupError("KDE returned an unexpected response.") from error


def call(address, method, signature="", *args, reply=True):
    return bus("call", address, method, signature, *args, reply=reply)


def setting(group, key, default):
    return run("kreadconfig6", "--file", "kwinrc", "--group", group, "--key", key, "--default", default).strip()


def enabled(group, key, default="false"):
    value = setting(group, key, default).lower()
    if value not in ("true", "false"):
        raise SetupError(f"Could not read the KDE setting {key}.")
    return value == "true"


def loaded(plugin="ktiler"):
    result = call(KWIN, "isScriptLoaded", "s", plugin)
    if not isinstance(result, bool):
        raise SetupError("Could not verify which KWin scripts are running.")
    return result


def configure(value):
    run("kwriteconfig6", "--file", "kwinrc", "--group", "Plugins",
        "--key", "ktilerEnabled", "--type", "bool", "true" if value else "false")
    if enabled("Plugins", "ktilerEnabled") != value:
        raise SetupError("KDE did not save ktiler's enable setting.")
    # Same KWin scripting call used by Apply in KWin Scripts.
    call(KWIN, "start", reply=False)


def wait_until_stopped():
    # The settings worker unloads itself after its controller disappears.
    deadline = time.monotonic() + 6
    while loaded() or loaded("ktiler-settings-worker"):
        if time.monotonic() >= deadline:
            raise SetupError("KWin did not unload ktiler and its settings worker.")
        time.sleep(0.1)
    if enabled("Plugins", "ktilerEnabled"):
        raise SetupError("ktiler is still enabled in KWin Scripts.")


def known_tilers():
    effects = set(bus("get-property", EFFECTS, "loadedEffects"))
    return list(dict.fromkeys(label for plugin, label in TILERS.items()
                              if plugin in effects or enabled("Plugins", plugin + "Enabled")
                              or loaded(plugin)))


def key_code(value):
    # Qt portable shortcut text. Fail closed for unsupported spellings or
    # multi-stroke custom bindings instead of guessing which global key to edit.
    flags = 0
    key = value
    while "+" in key:
        modifier, _, rest = key.partition("+")
        bit = QT_MODIFIERS.get(modifier.strip().lower(), 0)
        if not bit:
            break
        if flags & bit:
            return None
        flags |= bit
        key = rest.strip()
    upper = key.upper()
    if len(key) == 1 and len(upper) == 1 and key.isascii() and not key.isspace():
        return flags | ord(upper)
    if re.fullmatch(r"F([1-9]|[12][0-9]|3[0-5])", upper):
        return flags | (0x0100002F + int(upper[1:]))
    code = QT_KEYS.get(key.casefold())
    return flags | code if code else None


def bindings():
    register = enabled("Script-ktiler", "RegisterShortcuts", "true")
    result = []
    for name, key, label, fallback, _ in BINDINGS:
        value = setting("Script-ktiler", key, fallback) if register else ""
        display = US_LAYOUT.get(value, value) if value == fallback else value
        result.append((name, label, value, display, key_code(value)))
    return result


def matches(code, mode=0):
    return call(ACCEL, "globalShortcutsByKey", "(ai)(i)", 4, code, 0, 0, 0, mode)


def owner(binding, item):
    return item[0] == binding[0] and item[2] == "kwin" and item[4] == "default"


def conflicts(desired):
    count = collections.Counter(code for *_, code in desired if code)
    rows, targets = [], set()
    can_unbind = True
    for binding in desired:
        _, label, raw, display, code = binding
        if not raw:
            continue
        if code is None:
            rows.append((display, label, "Unsupported shortcut spelling; change it in ktiler Settings"))
            can_unbind = False
            continue
        if count[code] > 1:
            rows.append((display, label, "Another ktiler action uses this key"))
            can_unbind = False
        for match_type in (0, 2):  # KGlobalAccel::Equal and ::Shadowed.
            for entry in matches(code, match_type):
                if owner(binding, entry) or (match_type == 2 and code in entry[6]):
                    continue
                action, description, app, friendly, context = entry[:5]
                text = f"{friendly or app}: {description or action}"
                if match_type == 2:
                    text += " (part of a longer shortcut; resolve manually)"
                    can_unbind = False
                else:
                    targets.add((app, action, context, code))
                rows.append((display, label, text))
    return sorted(rows), sorted(targets), can_unbind


def action_keys(action_id):
    reply = call(ACCEL, "shortcutKeys", "as", 4, *action_id)
    try:
        sequences = {tuple(sequence) for (sequence,) in reply}
    except (ValueError, TypeError) as error:
        raise SetupError("KDE returned an invalid shortcut list.") from error
    if any(len(item) != 4 or not all(isinstance(key, int) for key in item) for item in sequences):
        raise SetupError("KDE returned an invalid shortcut sequence.")
    return sequences


def set_keys(action_id, sequences):
    keys = sorted(sequences)
    encoded = [value for seq in keys for value in (len(seq), *seq)]
    # setForeignShortcutKeys keeps the action, defaults, and other keys intact
    # and notifies the owning application, as KDE's own Shortcuts module does.
    call(ACCEL, "setForeignShortcutKeys", "asa(ai)", 4, *action_id, len(keys), *encoded, reply=False)
    if action_keys(action_id) != sequences:
        raise SetupError("KDE did not confirm the requested shortcut change.")


def unbind(targets, backup, undo):
    removals = collections.defaultdict(set)
    for app, action, context, code in targets:
        removals[(app + "|" + context, action, "", "")].add((code, 0, 0, 0))
    changes = []
    for action_id, drop in removals.items():
        before = action_keys(action_id)
        if not drop <= before:
            raise SetupError("A conflicting shortcut changed. No new keys were removed.")
        changes.append((action_id, before, before - drop))
    # The installer already backed up kglobalshortcutsrc. Also record the
    # live assignments so there is a backup even if KDE hadn't flushed it yet.
    number = 1 + len(list(backup.glob("live-shortcuts-*.json")))
    with (backup / f"live-shortcuts-{number}.json").open("x", encoding="utf-8") as log:
        json.dump([{"action": action_id[:2], "before": sorted(before), "after": sorted(after)}
                   for action_id, before, after in changes], log, indent=2)
    for action_id, before, after in changes:
        if action_keys(action_id) != before:
            raise SetupError("A shortcut changed during setup.")
        undo.append((action_id, before, after))
        set_keys(action_id, after)


def restore_keys(undo):
    warnings = []
    for action_id, before, after in reversed(undo):
        try:
            current = action_keys(action_id)
            if current == after:
                set_keys(action_id, before)
            elif current != before:
                warnings.append(action_id[1])
        except SetupError:
            warnings.append(action_id[1])
    if warnings:
        print("Could not safely restore these actions: " + clean(", ".join(warnings)) + ". See the backup above.")


class Screen:
    def __init__(self, interactive):
        self.interactive = interactive

    @property
    def columns(self):
        return shutil.get_terminal_size((80, 24)).columns if self.interactive else 76

    @property
    def width(self):
        return min(self.columns, 76)

    @property
    def gutter(self):
        return " " * ((self.columns - self.width) // 2)

    @property
    def color(self):
        return self.interactive and os.environ.get("TERM") not in ("", "dumb", None) and "NO_COLOR" not in os.environ

    def center(self, text):
        return text.center(self.width).rstrip() if self.interactive else text

    def line(self, text=""):
        print(self.gutter + text if text else "")

    def welcome(self):
        if not self.interactive or not WELCOME:
            return
        width = max(len(art) + len(label) for art, label in WELCOME)
        encoding = sys.stdout.encoding or "ascii"
        try:
            "".join(art + label for art, label in WELCOME).encode(encoding)
            can_print_banner = True
        except UnicodeEncodeError:
            can_print_banner = False
        print()
        if width > self.width or not can_print_banner:
            for _, label in WELCOME:
                label = label.strip()
                try:
                    label.encode(encoding)
                except UnicodeEncodeError:
                    label = label.replace("© ", "Copyright ")
                for line in textwrap.wrap(label, width=self.width):
                    self.line(self.center(line))
            return
        left = " " * ((self.width - width) // 2)
        for art, label in WELCOME:
            if self.color:
                art = "\033[36m" + art + "\033[0m"
            self.line(left + art + label)

    def note(self, text, indent=""):
        for line in textwrap.wrap(text, width=max(self.width, 16), initial_indent=indent,
                                  subsequent_indent=indent, break_on_hyphens=False):
            self.line(line)

    def section(self, title):
        print()
        self.line(title)
        self.line("-" * min(self.width, max(25, len(title))))

    def table(self, headers, rows, break_before=()):
        rows = [tuple(clean(cell) for cell in row) for row in rows]

        def spaced_rows():
            for index, row in enumerate(rows):
                if index in break_before:
                    print()
                yield row

        if not self.interactive:
            print(" | ".join(headers))
            for row in spaced_rows():
                print(" | ".join(row))
            return
        gap = 3 * (len(headers) - 1)
        widths = [max(map(len, column)) for column in zip(headers, *rows)]
        floors = [len(header) for header in headers]
        floors[0] = min(widths[0], max(floors[0], 14))
        if sum(floors) + gap > self.width:
            for key, *details in spaced_rows():
                self.note(key)
                for label, detail in zip(headers[1:], details):
                    if len(label) + len(detail) + 4 <= self.width:
                        self.note(f"{label}: {detail}", indent="  ")
                    else:
                        self.note(f"{label}:", indent="  ")
                        self.note(detail, indent="    ")
                print()
            return
        while sum(widths) + gap > self.width:
            widest = max(range(len(widths)), key=lambda col: widths[col] - floors[col])
            widths[widest] -= 1
        self.line(" | ".join(cell.ljust(width) for cell, width in zip(headers, widths)).rstrip())
        self.line("-+-".join("-" * width for width in widths))
        for row in spaced_rows():
            wrapped = [textwrap.wrap(cell, width, break_on_hyphens=False) or [""] for cell, width in zip(row, widths)]
            for index in range(max(map(len, wrapped))):
                self.line(" | ".join((col[index] if index < len(col) else "").ljust(width)
                                     for col, width in zip(wrapped, widths)).rstrip())


def warn(screen, message, disabled=True):
    status = ("⚠ SETUP NOT FINISHED — ktiler is installed but disabled." if disabled else
              "⚠ SETUP NOT FINISHED — ktiler is installed, but its activation could not be verified.")
    print()
    for line in textwrap.wrap(status, width=max(screen.width, 16)):
        screen.line("\033[33m" + line + "\033[0m" if screen.color else line)
    screen.note(message)
    screen.note("To enable manually: System Settings → KWin Scripts → tick ktiler → Apply.")
    screen.note("To edit bindings first, open ktiler Settings → Shortcuts.")


def terminal():
    if sys.stdout.isatty():
        try:
            tty = open("/dev/tty", encoding="utf-8", errors="replace")
            if os.tcgetpgrp(tty.fileno()) == os.getpgrp():
                return tty
            tty.close()
        except OSError:
            pass
    return None


def read_answer(screen, tty, prompt):
    if tty is None:
        return None
    print()
    lines = textwrap.wrap(prompt, width=max(screen.width, 16), break_on_hyphens=False)
    for line in lines[:-1]:
        screen.line(screen.center(line))
    print(screen.gutter + screen.center(lines[-1]), end=" ", flush=True)
    response = tty.readline()
    return response.strip().lower() if response else None


def ask(screen, tty, prompt, choices):
    while True:
        answer = read_answer(screen, tty, prompt)
        if answer is None:
            return "e"
        if answer in choices:
            return answer


def confirm_upgrade(installed, version, tty):
    if tty is None:
        raise SetupError("An upgrade needs a foreground terminal.")
    metadata = installed / "metadata.json"
    original = metadata.read_bytes()
    try:
        plugin = json.loads(original)["KPlugin"]
        current = plugin["Version"]
        if plugin["Id"] != "ktiler" or not re.fullmatch(r"[0-9]{1,9}(\.[0-9]{1,9}){2}", current):
            raise ValueError
    except (KeyError, TypeError, ValueError) as error:
        raise SetupError("Could not verify the installed ktiler package and version.") from error
    if tuple(map(int, current.split("."))) > tuple(map(int, version.split("."))):
        raise SetupError(f"Installed ktiler {current} is newer than {version}.")
    if not enabled("Plugins", "ktilerEnabled") or not loaded():
        raise SetupError("Could not confirm that ktiler is enabled and running.")

    screen = Screen(True)
    screen.section(f"ktiler {current} is currently running.")
    screen.note("The installer will back up your files and settings, then re-enable ktiler after setup. "
                "Reloading resets session-only layouts and may rearrange open windows.")
    action = "reinstall" if current == version else "upgrade to"
    answer = ask(screen, tty, f"Temporarily disable it and {action} {version}? [Y/n]", {"y", "yes", "n", "no", ""})
    if answer not in ("y", "yes", ""):
        screen.note("Upgrade cancelled. Nothing was changed.")
        sys.exit(2)
    if installed.is_symlink() or metadata.read_bytes() != original:
        raise SetupError("The installed package changed during setup. Run the installer again.")


def stop_for_upgrade(marker):
    # Recheck after the prompt and backup, before changing any live settings.
    if not enabled("Plugins", "ktilerEnabled") or not loaded():
        raise SetupError("The running state changed during setup. Run the installer again.")
    marker.touch(exist_ok=False)
    configure(False)
    wait_until_stopped()
    print("Temporarily disabled ktiler.")


def restore_upgrade(backup, installed, icon, launcher, replacing):
    if replacing:
        # Never replace a package that KWin might still be executing.
        wait_until_stopped()
        if installed.is_symlink() or (backup / "ktiler").is_symlink() or not (backup / "ktiler").is_dir():
            raise SetupError("Cannot safely restore the package directory.")
        # Prepare a complete copy on the installation filesystem first. A
        # failed KPackage upgrade may leave a partial package or none at all.
        with tempfile.TemporaryDirectory(dir=installed.parent) as staging:
            saved = Path(staging) / "saved"
            shutil.copytree(backup / "ktiler", saved, symlinks=True)
            if installed.exists():
                installed.rename(Path(staging) / "failed")
            saved.rename(installed)
        for target in (icon, launcher):
            saved = backup / target.name
            try:
                if saved.exists() or saved.is_symlink():
                    with tempfile.TemporaryDirectory(dir=target.parent) as staging:
                        pending = Path(staging) / target.name
                        shutil.copy2(saved, pending, follow_symlinks=False)
                        pending.replace(target)
                else:
                    target.unlink(missing_ok=True)
            except OSError:
                # A missing icon or launcher must not prevent restarting ktiler.
                print(f"Could not restore {target.name}. See the backup above.", file=sys.stderr)
    configure(True)
    deadline = time.monotonic() + 6
    while not loaded():
        if time.monotonic() >= deadline:
            raise SetupError("KWin did not reload the previous ktiler package.")
        time.sleep(0.1)
    print("Restored the previous ktiler installation and re-enabled it.")


def choose_gaps(screen, tty):
    if tty is None:
        return []
    changes = []

    def valid(value):
        return re.fullmatch(r"[0-9]{1,3}", value) and int(value) <= 256

    def pixels(key, prompt):
        previous = setting("Script-ktiler", key, "")
        default = int(previous) if valid(previous) else 0
        while True:
            answer = read_answer(screen, tty, f"{prompt} in pixels [{default}]:")
            if answer is None:
                raise SetupError("Setup was cancelled.")
            if not answer:
                return default
            if valid(answer):
                value = int(answer)
                if str(value) != previous:
                    changes.append((key, previous, str(value)))
                return value
            screen.note("Enter a whole number from 0 to 256, or press Enter to keep the value shown.")

    screen.section("Gaps")
    screen.note("Set the space between windows and around each display's work area. "
                "Press Enter to keep the value shown.")
    pixels("WindowGap", "Gap between windows")
    edge = pixels("DisplayEdgeGap", "Display edge gap")
    if edge:
        previous = setting("Script-ktiler", "DoubleDisplayGap", "")
        default = "y/N" if previous.lower() == "false" else "Y/n"
        screen.note(f"Where displays meet, use {2 * edge} px total (yes) or share {edge} px (no).")
        answer = ask(screen, tty, f"Double gap between adjacent displays? [{default}]", {"y", "yes", "n", "no", ""})
        if answer == "e":
            raise SetupError("Setup was cancelled.")
        if answer:
            value = "true" if answer in ("y", "yes") else "false"
            if value != previous:
                changes.append(("DoubleDisplayGap", previous, value))
    return changes


def write_gap(key, value):
    args = ("--", value) if value else ("--delete",)
    run("kwriteconfig6", "--file", "kwinrc", "--group", "Script-ktiler", "--key", key, *args)


def open_settings(screen):
    if shutil.which("kcmshell6"):
        try:
            subprocess.Popen(["kcmshell6", "--desktopfile", "org.ktiler.Settings",
                              "--caption", "ktiler Settings", "--icon", "ktiler", "--args",
                              "ktiler KWin/Script", "kwin/effects/configs/kcm_kwin4_genericscripted"],
                             stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                             stderr=subprocess.DEVNULL, start_new_session=True)
            return
        except OSError:
            pass
    screen.note("Could not open settings. Search for ktiler Settings in the Application Launcher.")


def verified(binding):
    expected = (binding[4], 0, 0, 0) if binding[4] else None
    return expected is not None and expected in action_keys(("kwin|default", binding[0], "", ""))


def show_conflicts(screen, rows):
    screen.section("Conflicting global shortcuts")
    screen.table(("Keystroke", "ktiler action", "Existing app and action"), rows)
    screen.note(f"{len(rows)} conflict(s). Change bindings in ktiler Settings or System Settings → Shortcuts.")


def finish(screen, tty, desired, *, already_running=False):
    rows = []
    break_before = set()
    previous = None
    for binding in desired:
        name, label, raw, display, _ = binding
        group = SHORTCUT_GROUPS[name]
        if rows and group != previous:
            break_before.add(len(rows))
        previous = group
        if raw:
            try:
                display += "" if verified(binding) else " (not registered)"
            except SetupError:
                display += " (not verified)"
        rows.append((display if raw else "Unbound", label))
    print()
    if already_running and any("(not " in display for display, _ in rows):
        screen.note("⚠ ktiler is already running, but some shortcuts are unavailable. Nothing was changed.")
    else:
        screen.line(screen.center("✓ ktiler is installed and enabled."))
    screen.section("YOUR SHORTCUTS")
    screen.table(("Keystroke", "Action"), rows, break_before)
    print()
    screen.note("Change shortcuts or tiling preferences anytime from ktiler Settings in the Application Launcher.")
    if tty is not None and ask(screen, tty, "Open ktiler Settings to change shortcuts now? [y/N]",
                               {"y", "yes", "n", "no", "", "e"}) in ("y", "yes"):
        open_settings(screen)


def setup(backup, tty, restart_marker=None):
    screen = Screen(tty is not None)
    screen.welcome()
    undo = []
    gap_changes = []
    changed_enablement = False
    disabled = False
    try:
        is_enabled = enabled("Plugins", "ktilerEnabled")
        is_loaded = loaded()
        if restart_marker and (tty is None or is_enabled or is_loaded):
            raise SetupError("Lost the terminal or ktiler changed state during the upgrade.")
        if is_enabled and is_loaded:
            desired = bindings()
            rows, _, _ = conflicts(desired)
            if rows:
                show_conflicts(screen, rows)
            finish(screen, tty, desired, already_running=True)
            return
        if is_enabled or is_loaded:
            raise SetupError("KWin's configured and running states differ. Check KWin Scripts before enabling.")
        disabled = True
        screen.section("Before enabling")
        screen.note("Checking for known auto-tilers and conflicting global shortcuts.")
        while True:
            tilers = known_tilers()
            if not tilers:
                break
            screen.section("Other tilers")
            screen.note("Known auto-tilers enabled or running: " + ", ".join(tilers) + ".")
            screen.note("Disable them in System Settings → KWin Scripts or Desktop Effects, then click Apply.")
            choice = ask(screen, tty, "[Enter] Recheck   [S] Skip this check   [E] Exit setup:", {"", "s", "e"})
            if choice == "e":
                raise SetupError("Another tiler may still be active.")
            if choice == "s":
                screen.note("Both tilers may try to arrange the same windows. Checking shortcuts next.")
                break

        while True:
            desired = bindings()
            report = conflicts(desired)
            rows, targets, can_unbind = report
            if not rows:
                break
            show_conflicts(screen, rows)
            choices = {"", "e"}
            prompt = "[Enter] Recheck   [E] Exit setup:"
            if can_unbind and targets:
                choices.add("u")
                prompt = f"[U] Unbind the {len(targets)} listed assignment(s)   " + prompt
            if tty is None:
                raise SetupError("Shortcut conflicts need an interactive terminal or manual changes.")
            choice = ask(screen, tty, prompt, choices)
            if choice == "e":
                raise SetupError("Shortcut conflicts were not resolved.")
            if choice == "u":
                fresh = bindings()
                if desired != fresh or report != conflicts(fresh):
                    screen.note("Shortcuts changed while you were deciding. Review the updated list.")
                    continue
                unbind(targets, backup, undo)
                screen.note("Removed the approved bindings. Checking KDE again.")

        for key, previous, chosen in choose_gaps(screen, tty):
            gap_changes.append((key, previous, chosen))
            write_gap(key, chosen)
            if setting("Script-ktiler", key, "") != chosen:
                raise SetupError(f"Could not save {key}.")
        changed_enablement = True
        disabled = False
        configure(True)
        deadline = time.monotonic() + 6
        while time.monotonic() < deadline:
            if loaded() and all(not binding[2] or verified(binding) for binding in desired):
                break
            time.sleep(0.2)
        else:
            raise SetupError("KWin did not load ktiler with all its expected shortcuts.")
        if restart_marker:
            restart_marker.unlink()
    except (SetupError, OSError, KeyboardInterrupt) as error:
        if changed_enablement:
            try:
                configure(False)
                wait_until_stopped()
                disabled = True
            except SetupError:
                pass
        for key, previous, chosen in reversed(gap_changes):
            try:
                if setting("Script-ktiler", key, "") == chosen:
                    write_gap(key, previous)
            except SetupError:
                screen.note(f"Could not restore {key}. See the backup above.")
        if undo:
            restore_keys(undo)
        if restart_marker:
            raise SetupError(clean(str(error)) or "Upgrade cancelled.") from error
        warn(screen, clean(str(error)) or "Setup was cancelled.", disabled)
        return
    try:
        finish(screen, tty, desired)
    except (SetupError, KeyboardInterrupt):
        print("Open ktiler Settings → Shortcuts to see your bindings.")


if __name__ == "__main__":
    if not BINDINGS:
        sys.exit("Run the generated install.sh, not the setup template.")
    for signum in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(signum, signal.default_int_handler)
    try:
        if sys.argv[1] == "--confirm-upgrade":
            confirm_upgrade(Path(sys.argv[2]), sys.argv[3], terminal())
        elif sys.argv[1] == "--stop-for-upgrade":
            stop_for_upgrade(Path(sys.argv[2]))
        elif sys.argv[1] == "--restore-upgrade":
            restore_upgrade(*map(Path, sys.argv[2:6]), sys.argv[6] == "true")
        else:
            setup(Path(sys.argv[1]), terminal(), Path(sys.argv[2]) if len(sys.argv) > 2 else None)
    except (SetupError, OSError, KeyboardInterrupt) as error:
        sys.exit(f"ktiler: {clean(str(error)) or 'Setup was cancelled.'}")
