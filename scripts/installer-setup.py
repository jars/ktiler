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
WIZARD_I18N = {}  # @@WIZARD_I18N@@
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

EN_WIZARD = {
    "slug": "",
    "tagline": "make room for what's next",
    "errCheck": "Could not complete a KDE check ({cmd}).",
    "errUnexpected": "KDE returned an unexpected response.",
    "errReadSetting": "Could not read the KDE setting {key}.",
    "errVerifyScripts": "Could not verify which KWin scripts are running.",
    "errSaveEnable": "KDE did not save ktiler's enable setting.",
    "errUnload": "KWin did not unload ktiler and its settings worker.",
    "errStillEnabled": "ktiler is still enabled in KWin Scripts.",
    "errUnsupportedSpelling": "Unsupported shortcut spelling; change it in ktiler Settings",
    "errDuplicateKey": "Another ktiler action uses this key",
    "errShadowed": " (part of a longer shortcut; resolve manually)",
    "errInvalidShortcuts": "KDE returned an invalid shortcut list.",
    "errInvalidSequence": "KDE returned an invalid shortcut sequence.",
    "errConfirmShortcut": "KDE did not confirm the requested shortcut change.",
    "errConflictChanged": "A conflicting shortcut changed. No new keys were removed.",
    "errShortcutChanged": "A shortcut changed during setup.",
    "errRestoreKeys": "Could not safely restore these actions: {names}. See the backup above.",
    "warnDisabled": "⚠ SETUP NOT FINISHED — ktiler is installed but disabled.",
    "warnUnverified": "⚠ SETUP NOT FINISHED — ktiler is installed, but its activation could not be verified.",
    "warnManual": "To enable manually: System Settings → KWin Scripts → tick ktiler → Apply.",
    "warnEditFirst": "To edit bindings first, open ktiler Settings → Shortcuts.",
    "errUpgradeTty": "An upgrade needs a foreground terminal.",
    "errVerifyPkg": "Could not verify the installed ktiler package and version.",
    "errNewerInstalled": "Installed ktiler {current} is newer than {version}.",
    "errConfirmRunning": "Could not confirm that ktiler is enabled and running.",
    "upgradeRunning": "ktiler {current} is currently running.",
    "upgradeNote": "The installer will back up your files and settings, then re-enable ktiler after setup. Reloading resets session-only layouts and may rearrange open windows.",
    "promptReinstall": "Temporarily disable it and reinstall {version}? [Y/n]",
    "promptUpgrade": "Temporarily disable it and upgrade to {version}? [Y/n]",
    "upgradeCancelled": "Upgrade cancelled. Nothing was changed.",
    "errPkgChanged": "The installed package changed during setup. Run the installer again.",
    "errStateChanged": "The running state changed during setup. Run the installer again.",
    "tempDisabled": "Temporarily disabled ktiler.",
    "errRestoreDir": "Cannot safely restore the package directory.",
    "errRestoreFile": "Could not restore {name}. See the backup above.",
    "errReloadPrev": "KWin did not reload the previous ktiler package.",
    "restoredPrev": "Restored the previous ktiler installation and re-enabled it.",
    "setupCancelled": "Setup was cancelled.",
    "upgradeCancelledErr": "Upgrade cancelled.",
    "gapPromptPixels": "{prompt} in pixels [{default}]:",
    "gapInvalid": "Enter a whole number from 0 to 256, or press Enter to keep the value shown.",
    "gapsHeading": "Gaps",
    "gapsNote": "Set the space between windows and around each display's work area. Press Enter to keep the value shown.",
    "gapBetweenWindows": "Gap between windows",
    "gapDisplayEdge": "Display edge gap",
    "gapDoubleExplain": "Where displays meet, use {double} px total (yes) or share {single} px (no).",
    "gapDoublePrompt": "Double gap between adjacent displays? [{default}]",
    "openSettingsFailed": "Could not open settings. Search for ktiler Settings in the Application Launcher.",
    "conflictsHeading": "Conflicting global shortcuts",
    "colKeystroke": "Keystroke",
    "colKtilerAction": "ktiler action",
    "colExistingAction": "Existing app and action",
    "colAction": "Action",
    "conflictsSummary": "{count} conflict(s). Change bindings in ktiler Settings or System Settings → Shortcuts.",
    "notRegistered": " (not registered)",
    "notVerified": " (not verified)",
    "unbound": "Unbound",
    "alreadyRunningPartial": "⚠ ktiler is already running, but some shortcuts are unavailable. Nothing was changed.",
    "installedEnabled": "✓ ktiler is installed and enabled.",
    "yourShortcuts": "YOUR SHORTCUTS",
    "changeAnytime": "Change shortcuts or tiling preferences anytime from ktiler Settings in the Application Launcher.",
    "openSettingsPrompt": "Open ktiler Settings to change shortcuts now? [y/N]",
    "errLostTty": "Lost the terminal or ktiler changed state during the upgrade.",
    "errStateDiff": "KWin's configured and running states differ. Check KWin Scripts before enabling.",
    "beforeEnabling": "Before enabling",
    "checkingNote": "Checking for known auto-tilers and conflicting global shortcuts.",
    "waitingForKWin": "Waiting for KWin to detect the new script…",
    "otherTilers": "Other tilers",
    "tilersList": "Known auto-tilers enabled or running: {tilers}.",
    "tilersDisable": "Disable them in System Settings → KWin Scripts or Desktop Effects, then click Apply.",
    "tilersPrompt": "[Enter] Recheck   [S] Skip this check   [E] Exit setup:",
    "errOtherTiler": "Another tiler may still be active.",
    "tilersSkipped": "Both tilers may try to arrange the same windows. Checking shortcuts next.",
    "conflictsPromptBase": "[Enter] Recheck   [E] Exit setup:",
    "conflictsPromptUnbind": "[U] Unbind the {count} listed assignment(s)   ",
    "errConflictsTty": "Shortcut conflicts need an interactive terminal or manual changes.",
    "errConflictsUnresolved": "Shortcut conflicts were not resolved.",
    "shortcutsChangedReview": "Shortcuts changed while you were deciding. Review the updated list.",
    "removedApproved": "Removed the approved bindings. Checking KDE again.",
    "errSaveKey": "Could not save {key}.",
    "errLoadShortcuts": "KWin did not load ktiler with all its expected shortcuts.",
    "errRestoreKey": "Could not restore {key}. See the backup above.",
    "fallbackSeeBindings": "Open ktiler Settings → Shortcuts to see your bindings.",
    "keys": {
        "yes": ["y", "yes"],
        "no": ["n", "no"],
        "skip": ["s"],
        "unbind": ["u"],
        "exit": ["e"],
    },
    "actions": {},
}

YN_HINTS = {
    "de": ("J/n", "j/N"),
    "es": ("S/n", "s/N"),
    "pt-BR": ("S/n", "s/N"),
    "fr": ("O/n", "o/N"),
    "pl": ("T/n", "t/N"),
    "it": ("S/n", "s/N"),
    "ru": ("Д/н", "д/Н"),
    "sv": ("J/n", "j/N"),
}


def detect_lang():
    raw = (
        os.environ.get("KTILER_LANG")
        or os.environ.get("LC_ALL")
        or os.environ.get("LC_MESSAGES")
        or os.environ.get("LANG")
        or ""
    )
    raw = raw.split(".", 1)[0].split("@", 1)[0].strip().lower().replace("_", "-")
    if not raw or raw in ("c", "posix"):
        return "en"
    if raw.startswith(("zh-tw", "zh-hk", "zh-mo", "zh-hant")):
        return "en"
    if raw == "zh" or raw.startswith(("zh-cn", "zh-sg", "zh-hans")):
        return "zh-CN"
    if raw.startswith("pt"):
        return "pt-BR"
    base = raw.split("-", 1)[0]
    if base in WIZARD_I18N:
        return base
    return "en"


ACTIVE_LANG = detect_lang()
CATALOG = WIZARD_I18N.get(ACTIVE_LANG, EN_WIZARD)


def t(key, **kwargs):
    template = CATALOG.get(key, EN_WIZARD[key])
    return template.format(**kwargs) if kwargs else template


def t_action(label):
    return CATALOG.get("actions", {}).get(label, label)


def key_set(name):
    return set(EN_WIZARD["keys"][name]) | set(CATALOG.get("keys", {}).get(name, ()))


def char_width(ch):
    if unicodedata.combining(ch):
        return 0
    return 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1


def display_width(text):
    return sum(char_width(ch) for ch in text)


def pad_right(text, width):
    pad = width - display_width(text)
    return text + (" " * pad if pad > 0 else "")


def center_text(text, width):
    pad = width - display_width(text)
    if pad <= 0:
        return text
    left = pad // 2
    return (" " * left) + text


class SetupError(Exception):
    pass


def clean(text):
    return "".join(c if not unicodedata.category(c).startswith("C") else " " for c in text)


def run(*args):
    try:
        return subprocess.run(args, check=True, text=True, capture_output=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError) as error:
        raise SetupError(t("errCheck", cmd=args[0])) from error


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
        raise SetupError(t("errUnexpected")) from error


def call(address, method, signature="", *args, reply=True):
    return bus("call", address, method, signature, *args, reply=reply)


def setting(group, key, default):
    return run("kreadconfig6", "--file", "kwinrc", "--group", group, "--key", key, "--default", default).strip()


def enabled(group, key, default="false"):
    value = setting(group, key, default).lower()
    if value not in ("true", "false"):
        raise SetupError(t("errReadSetting", key=key))
    return value == "true"


def loaded(plugin="ktiler"):
    result = call(KWIN, "isScriptLoaded", "s", plugin)
    if not isinstance(result, bool):
        raise SetupError(t("errVerifyScripts"))
    return result


def configure(value):
    run("kwriteconfig6", "--file", "kwinrc", "--group", "Plugins",
        "--key", "ktilerEnabled", "--type", "bool", "true" if value else "false")
    if enabled("Plugins", "ktilerEnabled") != value:
        raise SetupError(t("errSaveEnable"))
    # Same KWin scripting call used by Apply in KWin Scripts.
    call(KWIN, "start", reply=False)


def discover_new_script(screen):
    # KPackage caches its list of scripts for the first 20 seconds of a
    # session. Polling isScriptLoaded alone cannot refresh that list. Retry
    # Apply only for a missing, newly installed script, never for upgrades
    # or a running script that is still registering shortcuts.
    if loaded():
        return
    screen.note(t("waitingForKWin"))
    for delay in (1, 2, 3, 4, 4, 4, 4):
        time.sleep(delay)
        if not enabled("Plugins", "ktilerEnabled"):
            raise SetupError(t("errSaveEnable"))
        if loaded():
            return
        call(KWIN, "start", reply=False)
        if loaded():
            return
    raise SetupError(t("errLoadShortcuts"))


def wait_until_stopped():
    # The settings worker unloads itself after its controller disappears.
    deadline = time.monotonic() + 6
    while loaded() or loaded("ktiler-settings-worker"):
        if time.monotonic() >= deadline:
            raise SetupError(t("errUnload"))
        time.sleep(0.1)
    if enabled("Plugins", "ktilerEnabled"):
        raise SetupError(t("errStillEnabled"))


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
        result.append((name, t_action(label), value, display, key_code(value)))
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
            rows.append((display, label, t("errUnsupportedSpelling")))
            can_unbind = False
            continue
        if count[code] > 1:
            rows.append((display, label, t("errDuplicateKey")))
            can_unbind = False
        for match_type in (0, 2):  # KGlobalAccel::Equal and ::Shadowed.
            for entry in matches(code, match_type):
                if owner(binding, entry) or (match_type == 2 and code in entry[6]):
                    continue
                action, description, app, friendly, context = entry[:5]
                text = f"{friendly or app}: {description or action}"
                if match_type == 2:
                    text += t("errShadowed")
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
        raise SetupError(t("errInvalidShortcuts")) from error
    if any(len(item) != 4 or not all(isinstance(key, int) for key in item) for item in sequences):
        raise SetupError(t("errInvalidSequence"))
    return sequences


def set_keys(action_id, sequences):
    keys = sorted(sequences)
    encoded = [value for seq in keys for value in (len(seq), *seq)]
    # setForeignShortcutKeys keeps the action, defaults, and other keys intact
    # and notifies the owning application, as KDE's own Shortcuts module does.
    call(ACCEL, "setForeignShortcutKeys", "asa(ai)", 4, *action_id, len(keys), *encoded, reply=False)
    if action_keys(action_id) != sequences:
        raise SetupError(t("errConfirmShortcut"))


def unbind(targets, backup, undo):
    removals = collections.defaultdict(set)
    for app, action, context, code in targets:
        removals[(app + "|" + context, action, "", "")].add((code, 0, 0, 0))
    changes = []
    for action_id, drop in removals.items():
        before = action_keys(action_id)
        if not drop <= before:
            raise SetupError(t("errConflictChanged"))
        changes.append((action_id, before, before - drop))
    # The installer already backed up kglobalshortcutsrc. Also record the
    # live assignments so there is a backup even if KDE hadn't flushed it yet.
    number = 1 + len(list(backup.glob("live-shortcuts-*.json")))
    with (backup / f"live-shortcuts-{number}.json").open("x", encoding="utf-8") as log:
        json.dump([{"action": action_id[:2], "before": sorted(before), "after": sorted(after)}
                   for action_id, before, after in changes], log, indent=2)
    for action_id, before, after in changes:
        if action_keys(action_id) != before:
            raise SetupError(t("errShortcutChanged"))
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
        print(t("errRestoreKeys", names=clean(", ".join(warnings))))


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
        return center_text(text, self.width).rstrip() if self.interactive else text

    def line(self, text=""):
        print(self.gutter + text if text else "")

    def welcome(self):
        if not self.interactive or not WELCOME:
            return
        rows = []
        slug = CATALOG.get("slug", "")
        for index, (art, label) in enumerate(WELCOME):
            if index == 4 and label:
                label = "   " + t("tagline")
            elif index == 9 and label and slug:
                label = f"   ktiler.org/{slug}/"
            rows.append((art, label))
        width = max(display_width(art) + display_width(label) for art, label in rows)
        encoding = sys.stdout.encoding or "ascii"
        try:
            "".join(art + label for art, label in rows).encode(encoding)
            can_print_banner = True
        except UnicodeEncodeError:
            can_print_banner = False
        print()
        if width > self.width or not can_print_banner:
            for _, label in rows:
                label = label.strip()
                try:
                    label.encode(encoding)
                except UnicodeEncodeError:
                    label = label.replace("© ", "Copyright ")
                for line in textwrap.wrap(label, width=self.width):
                    self.line(self.center(line))
            return
        left = " " * ((self.width - width) // 2)
        for art, label in rows:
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
        self.line("-" * min(self.width, max(25, display_width(title))))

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
        widths = [max(map(display_width, column)) for column in zip(headers, *rows)]
        floors = [display_width(header) for header in headers]
        floors[0] = min(widths[0], max(floors[0], 14))
        if sum(floors) + gap > self.width:
            for key, *details in spaced_rows():
                self.note(key)
                for label, detail in zip(headers[1:], details):
                    if display_width(label) + display_width(detail) + 4 <= self.width:
                        self.note(f"{label}: {detail}", indent="  ")
                    else:
                        self.note(f"{label}:", indent="  ")
                        self.note(detail, indent="    ")
                print()
            return
        while sum(widths) + gap > self.width:
            widest = max(range(len(widths)), key=lambda col: widths[col] - floors[col])
            widths[widest] -= 1
        self.line(" | ".join(pad_right(cell, width) for cell, width in zip(headers, widths)).rstrip())
        self.line("-+-".join("-" * width for width in widths))
        for row in spaced_rows():
            wrapped = [textwrap.wrap(cell, max(1, width), break_on_hyphens=False) or [""]
                       for cell, width in zip(row, widths)]
            for index in range(max(map(len, wrapped))):
                self.line(" | ".join(pad_right(col[index] if index < len(col) else "", width)
                                     for col, width in zip(wrapped, widths)).rstrip())


def warn(screen, message, disabled=True):
    status = t("warnDisabled") if disabled else t("warnUnverified")
    print()
    for line in textwrap.wrap(status, width=max(screen.width, 16)):
        screen.line("\033[33m" + line + "\033[0m" if screen.color else line)
    screen.note(message)
    screen.note(t("warnManual"))
    screen.note(t("warnEditFirst"))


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
        raise SetupError(t("errUpgradeTty"))
    metadata = installed / "metadata.json"
    original = metadata.read_bytes()
    try:
        plugin = json.loads(original)["KPlugin"]
        current = plugin["Version"]
        if plugin["Id"] != "ktiler" or not re.fullmatch(r"[0-9]{1,9}(\.[0-9]{1,9}){2}", current):
            raise ValueError
    except (KeyError, TypeError, ValueError) as error:
        raise SetupError(t("errVerifyPkg")) from error
    if tuple(map(int, current.split("."))) > tuple(map(int, version.split("."))):
        raise SetupError(t("errNewerInstalled", current=current, version=version))
    if not enabled("Plugins", "ktilerEnabled") or not loaded():
        raise SetupError(t("errConfirmRunning"))

    screen = Screen(True)
    screen.section(t("upgradeRunning", current=current))
    screen.note(t("upgradeNote"))
    prompt = t("promptReinstall" if current == version else "promptUpgrade", version=version)
    yes_keys = key_set("yes")
    no_keys = key_set("no")
    answer = ask(screen, tty, prompt, yes_keys | no_keys | {""})
    if answer not in yes_keys and answer != "":
        screen.note(t("upgradeCancelled"))
        sys.exit(2)
    if installed.is_symlink() or metadata.read_bytes() != original:
        raise SetupError(t("errPkgChanged"))


def stop_for_upgrade(marker):
    # Recheck after the prompt and backup, before changing any live settings.
    if not enabled("Plugins", "ktilerEnabled") or not loaded():
        raise SetupError(t("errStateChanged"))
    marker.touch(exist_ok=False)
    configure(False)
    wait_until_stopped()
    print(t("tempDisabled"))


def restore_upgrade(backup, installed, icon, launcher, replacing):
    if replacing:
        # Never replace a package that KWin might still be executing.
        wait_until_stopped()
        if installed.is_symlink() or (backup / "ktiler").is_symlink() or not (backup / "ktiler").is_dir():
            raise SetupError(t("errRestoreDir"))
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
                print(t("errRestoreFile", name=target.name), file=sys.stderr)
    configure(True)
    deadline = time.monotonic() + 6
    while not loaded():
        if time.monotonic() >= deadline:
            raise SetupError(t("errReloadPrev"))
        time.sleep(0.1)
    print(t("restoredPrev"))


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
            answer = read_answer(screen, tty, t("gapPromptPixels", prompt=prompt, default=default))
            if answer is None:
                raise SetupError(t("setupCancelled"))
            if not answer:
                return default
            if valid(answer):
                value = int(answer)
                if str(value) != previous:
                    changes.append((key, previous, str(value)))
                return value
            screen.note(t("gapInvalid"))

    screen.section(t("gapsHeading"))
    screen.note(t("gapsNote"))
    pixels("WindowGap", t("gapBetweenWindows"))
    edge = pixels("DisplayEdgeGap", t("gapDisplayEdge"))
    if edge:
        previous = setting("Script-ktiler", "DoubleDisplayGap", "")
        yes_hint, no_hint = YN_HINTS.get(ACTIVE_LANG, ("Y/n", "y/N"))
        default = no_hint if previous.lower() == "false" else yes_hint
        screen.note(t("gapDoubleExplain", double=2 * edge, single=edge))
        yes_keys = key_set("yes")
        no_keys = key_set("no")
        answer = ask(screen, tty, t("gapDoublePrompt", default=default), yes_keys | no_keys | {""})
        if answer == "e":
            raise SetupError(t("setupCancelled"))
        if answer:
            value = "true" if answer in yes_keys else "false"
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
    screen.note(t("openSettingsFailed"))


def verified(binding):
    expected = (binding[4], 0, 0, 0) if binding[4] else None
    return expected is not None and expected in action_keys(("kwin|default", binding[0], "", ""))


def show_conflicts(screen, rows):
    screen.section(t("conflictsHeading"))
    screen.table((t("colKeystroke"), t("colKtilerAction"), t("colExistingAction")), rows)
    screen.note(t("conflictsSummary", count=len(rows)))


def finish(screen, tty, desired, *, already_running=False):
    rows = []
    break_before = set()
    previous = None
    unregistered = False
    for binding in desired:
        name, label, raw, display, _ = binding
        group = SHORTCUT_GROUPS[name]
        if rows and group != previous:
            break_before.add(len(rows))
        previous = group
        if raw:
            try:
                if not verified(binding):
                    display += t("notRegistered")
                    unregistered = True
            except SetupError:
                display += t("notVerified")
                unregistered = True
        rows.append((display if raw else t("unbound"), label))
    print()
    if already_running and unregistered:
        screen.note(t("alreadyRunningPartial"))
    else:
        screen.line(screen.center(t("installedEnabled")))
    screen.section(t("yourShortcuts"))
    screen.table((t("colKeystroke"), t("colAction")), rows, break_before)
    print()
    screen.note(t("changeAnytime"))
    yes_keys = key_set("yes")
    no_keys = key_set("no")
    if tty is not None and ask(screen, tty, t("openSettingsPrompt"),
                               yes_keys | no_keys | {"", "e"}) in yes_keys:
        open_settings(screen)


def setup(backup, tty, restart_marker=None, *, fresh_install=False):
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
            raise SetupError(t("errLostTty"))
        if is_enabled and is_loaded:
            desired = bindings()
            rows, _, _ = conflicts(desired)
            if rows:
                show_conflicts(screen, rows)
            finish(screen, tty, desired, already_running=True)
            return
        if is_enabled or is_loaded:
            raise SetupError(t("errStateDiff"))
        disabled = True
        screen.section(t("beforeEnabling"))
        screen.note(t("checkingNote"))
        skip_keys = key_set("skip")
        exit_keys = key_set("exit")
        unbind_keys = key_set("unbind")
        while True:
            tilers = known_tilers()
            if not tilers:
                break
            screen.section(t("otherTilers"))
            screen.note(t("tilersList", tilers=", ".join(tilers)))
            screen.note(t("tilersDisable"))
            choice = ask(screen, tty, t("tilersPrompt"), {""} | skip_keys | exit_keys)
            if choice in exit_keys:
                raise SetupError(t("errOtherTiler"))
            if choice in skip_keys:
                screen.note(t("tilersSkipped"))
                break

        while True:
            desired = bindings()
            report = conflicts(desired)
            rows, targets, can_unbind = report
            if not rows:
                break
            show_conflicts(screen, rows)
            choices = {""} | exit_keys
            prompt = t("conflictsPromptBase")
            if can_unbind and targets:
                choices |= unbind_keys
                prompt = t("conflictsPromptUnbind", count=len(targets)) + prompt
            if tty is None:
                raise SetupError(t("errConflictsTty"))
            choice = ask(screen, tty, prompt, choices)
            if choice in exit_keys:
                raise SetupError(t("errConflictsUnresolved"))
            if choice in unbind_keys:
                fresh = bindings()
                if desired != fresh or report != conflicts(fresh):
                    screen.note(t("shortcutsChangedReview"))
                    continue
                unbind(targets, backup, undo)
                screen.note(t("removedApproved"))

        for key, previous, chosen in choose_gaps(screen, tty):
            gap_changes.append((key, previous, chosen))
            write_gap(key, chosen)
            if setting("Script-ktiler", key, "") != chosen:
                raise SetupError(t("errSaveKey", key=key))
        changed_enablement = True
        disabled = False
        configure(True)
        if fresh_install:
            discover_new_script(screen)
        deadline = time.monotonic() + 6
        while time.monotonic() < deadline:
            if loaded() and all(not binding[2] or verified(binding) for binding in desired):
                break
            time.sleep(0.2)
        else:
            raise SetupError(t("errLoadShortcuts"))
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
                screen.note(t("errRestoreKey", key=key))
        if undo:
            restore_keys(undo)
        if restart_marker:
            raise SetupError(clean(str(error)) or t("upgradeCancelledErr")) from error
        warn(screen, clean(str(error)) or t("setupCancelled"), disabled)
        return
    try:
        finish(screen, tty, desired)
    except (SetupError, KeyboardInterrupt):
        print(t("fallbackSeeBindings"))


if __name__ == "__main__":
    if not BINDINGS:
        sys.exit("Run the generated install.sh, not the setup template.")
    for signum in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(signum, signal.default_int_handler)
    try:
        if sys.argv[1] == "--fresh":
            setup(Path(sys.argv[2]), terminal(), fresh_install=True)
        elif sys.argv[1] == "--confirm-upgrade":
            confirm_upgrade(Path(sys.argv[2]), sys.argv[3], terminal())
        elif sys.argv[1] == "--stop-for-upgrade":
            stop_for_upgrade(Path(sys.argv[2]))
        elif sys.argv[1] == "--restore-upgrade":
            restore_upgrade(*map(Path, sys.argv[2:6]), sys.argv[6] == "true")
        else:
            setup(Path(sys.argv[1]), terminal(), Path(sys.argv[2]) if len(sys.argv) > 2 else None)
    except (SetupError, OSError, KeyboardInterrupt) as error:
        sys.exit(f"ktiler: {clean(str(error)) or t('setupCancelled')}")
