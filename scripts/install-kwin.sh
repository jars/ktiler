#!/bin/sh
# @@HEADER@@
#
# Generated for ktiler.org by npm run build:kwin. Run as your regular desktop user.
set -eu

@@SHELL_I18N@@

fmt() {
    template=$1
    shift
    # shellcheck disable=SC2059
    printf "$template" "$@"
}

fail() {
    printf 'ktiler: %s\n' "$*" >&2
    exit 1
}

need() {
    command -v "$1" >/dev/null 2>&1 || fail "$(fmt "$M_NEED_CMD" "$1")"
}

check_session() {
    requirement=$M_REQUIREMENT
    [ "${XDG_SESSION_TYPE:-}" = wayland ] ||
        fail "$requirement $(fmt "$M_SESSION_TYPE" "${XDG_SESSION_TYPE:-unknown}")"
    case ":${XDG_CURRENT_DESKTOP:-}:" in
        *:KDE:*) ;;
        *) fail "$requirement $(fmt "$M_CURRENT_DESKTOP" "${XDG_CURRENT_DESKTOP:-unknown}")" ;;
    esac
    command -v plasmashell >/dev/null 2>&1 || fail "$requirement $M_NO_PLASMASHELL"
    plasma_version=$(plasmashell --version 2>/dev/null) ||
        fail "$requirement $M_NO_PLASMA_VERSION"
    case $plasma_version in
        plasmashell\ *.*) plasma_version=${plasma_version#plasmashell } ;;
        *) fail "$requirement $M_NO_PLASMA_VERSION" ;;
    esac
    major=${plasma_version%%.*}
    minor=${plasma_version#*.}
    minor=${minor%%.*}
    case "$major:$minor" in
        :*|*:|*:*:*|*[!0-9:]*) fail "$requirement $M_NO_PLASMA_VERSION" ;;
    esac
    if [ "$major" -gt 6 ] || { [ "$major" -eq 6 ] && [ "$minor" -ge 3 ]; }; then
        return
    fi
    fail "$requirement $(fmt "$M_DETECTED_PLASMA" "$plasma_version")"
}

xdg_home() {
    case $1 in
        /*) printf '%s\n' "$1" ;;
        *) printf '%s\n' "$HOME/$2" ;;
    esac
}

script_loaded() {
    # The Qt D-Bus client has different executable names across distributions.
    for client in qdbus6 qdbus-qt6; do
        if command -v "$client" >/dev/null 2>&1; then
            loaded=$("$client" org.kde.KWin /Scripting org.kde.kwin.Scripting.isScriptLoaded ktiler 2>/dev/null) || loaded=
            case $loaded in true|false) printf '%s\n' "$loaded"; return ;; esac
        fi
    done
    if command -v gdbus >/dev/null 2>&1; then
        loaded=$(gdbus call --session --timeout 5 --dest org.kde.KWin --object-path /Scripting \
            --method org.kde.kwin.Scripting.isScriptLoaded ktiler 2>/dev/null) || loaded=
        case $loaded in '(false,)') printf 'false\n'; return ;; '(true,)') printf 'true\n'; return ;; esac
    fi
    if command -v busctl >/dev/null 2>&1; then
        loaded=$(busctl --user --timeout=5s call org.kde.KWin /Scripting \
            org.kde.kwin.Scripting isScriptLoaded s ktiler 2>/dev/null) || loaded=
        case $loaded in 'b false') printf 'false\n'; return ;; 'b true') printf 'true\n'; return ;; esac
    fi
    return 1
}

read_enablement() {
    need kreadconfig6
    kreadconfig6 --file kwinrc --group Plugins --key ktilerEnabled --default false
}

check_upgrade() {
    message=$M_UPGRADE_HINT
    enabled=$(read_enablement) || fail "$M_NO_READ_ENABLE $message"
    loaded=$(script_loaded) || fail "$M_NO_VERIFY_UNLOADED $message"
    case "$enabled:$loaded" in
        false:false) return ;;
        true:true) ;;
        *) fail "$M_STATE_MISMATCH $message" ;;
    esac
    [ -t 1 ] || fail "$M_NEED_TTY $message"
    for program in python3 busctl kwriteconfig6; do
        command -v "$program" >/dev/null 2>&1 || fail "$(fmt "$M_NEED_UPGRADE_PROG" "$program") $message"
    done
    if run_setup --confirm-upgrade "$installed" "$version"; then
        live_upgrade=true
    else
        # Declining the prompt leaves the running installation entirely alone.
        [ "$?" -ne 2 ] || exit 0
        fail "$M_NO_CONFIRM_UPGRADE $message"
    fi
}

cleanup() {
    trap '' HUP INT TERM
    set +e
    # The setup helper arms recovery before disabling ktiler and disarms it
    # once the new script and its shortcuts have been verified.
    if [ -f "$temporary/restart" ]; then
        printf '\n%s\n' "$M_RESTORING_PREV" >&2
        run_setup --restore-upgrade "$backup" "$installed" "$icon" "$launcher" "$replacing" ||
            printf 'ktiler: %s\n' "$(fmt "$M_RECOVERY_FAILED" "$backup")" >&2
    fi
    rm -rf -- "$temporary"
}

prepare_fresh_install() {
    # KDE can keep the enable flag after uninstalling a script. Do not expose
    # its replacement to KWin until the wizard can run the checks.
    enabled=$(read_enablement) || fail "$M_NO_READ_ENABLE"
    case "$enabled" in
        false) return ;;
        true) ;;
        *) fail "$M_NO_READ_ENABLE" ;;
    esac
    loaded=$(script_loaded) || fail "$M_NO_VERIFY_UNLOADED"
    [ "$loaded" = false ] || fail "$M_STILL_RUNNING_REMOVED"
    need kwriteconfig6
    kwriteconfig6 --file kwinrc --group Plugins --key ktilerEnabled --type bool false ||
        fail "$M_NO_CLEAR_ENABLE"
    [ "$(read_enablement)" = false ] || fail "$M_NO_VERIFY_DISABLED"
    printf '%s\n' "$M_CLEARED_ENABLE"
}

has_system_package() (
    IFS=:
    set -f
    for data_dir in ${XDG_DATA_DIRS:-/usr/local/share:/usr/share}; do
        case $data_dir in /*) [ ! -f "$data_dir/kwin/scripts/ktiler/metadata.json" ] || exit 0 ;; esac
    done
    exit 1
)

run_setup() {
    python3 -u - "$@" <<'KTILER_SETUP'
@@SETUP@@
KTILER_SETUP
}

setup_desktop() {
    for program in python3 busctl kreadconfig6 kwriteconfig6; do
        if ! command -v "$program" >/dev/null 2>&1; then
            warning=$M_SETUP_NOT_VERIFIED
            if [ -t 1 ] && [ -n "${TERM:-}" ] && [ "$TERM" != dumb ] && [ "${NO_COLOR+x}" != x ]; then
                printf '\n\033[33m%s\033[0m\n' "$warning"
            else
                printf '\n%s\n' "$warning"
            fi
            printf '%s\n%s\n' "$(fmt "$M_AUTO_SETUP_NEEDS" "$program")" "$M_MANUAL_ENABLE"
            return
        fi
    done
    if [ "$action" = --install ]; then
        run_setup --fresh "$1"
    else
        run_setup "$1"
    fi
}

install_tray() {
    if command -v python3 >/dev/null 2>&1; then
        if cat > "$temporary/tray.py" <<'KTILER_TRAY'
@@TRAY@@
KTILER_TRAY
        then
            if python3 "$temporary/tray.py" --install; then
                printf '%s\n' "$M_TRAY_INSTALLED"
                return
            fi
        fi
    fi
    printf '%s\n' "$M_TRAY_SKIPPED" >&2
}

install_locales() {
    if [ -d "$candidate/contents/locale" ]; then
        for mo in "$candidate"/contents/locale/*/LC_MESSAGES/kwin_script_ktiler.mo; do
            [ -f "$mo" ] || continue
            rel=${mo#"$candidate/contents/"}
            mkdir -p -- "$XDG_DATA_HOME/$(dirname -- "$rel")"
            install -m 644 -- "$mo" "$XDG_DATA_HOME/$rel"
        done
    fi
}

main() {
    init_messages
    [ "$(id -u)" -ne 0 ] || fail "$M_NO_SUDO"
    check_session
    for command in sha256sum kpackagetool6 diff; do need "$command"; done

    download_url='@@DOWNLOAD_URL@@'
    archive_sha256='@@ARCHIVE_SHA256@@'
    version='@@VERSION@@'
    [ "$download_url" = "https://github.com/jars/ktiler/releases/download/v$version/ktiler-branded.kwinscript" ] ||
        fail "$M_USE_GENERATED"

    XDG_DATA_HOME=$(xdg_home "${XDG_DATA_HOME:-}" .local/share)
    XDG_CONFIG_HOME=$(xdg_home "${XDG_CONFIG_HOME:-}" .config)
    XDG_STATE_HOME=$(xdg_home "${XDG_STATE_HOME:-}" .local/state)
    export XDG_DATA_HOME XDG_CONFIG_HOME XDG_STATE_HOME
    package_root=$XDG_DATA_HOME/kwin/scripts
    installed=$package_root/ktiler
    theme=$XDG_DATA_HOME/icons/hicolor
    icon=$theme/256x256/apps/ktiler.png
    launcher=$XDG_DATA_HOME/applications/org.ktiler.Settings.desktop

    temporary=$(mktemp -d) || fail "$M_NO_TMPDIR"
    trap cleanup EXIT
    trap 'exit 1' HUP INT TERM
    archive=$temporary/ktiler.kwinscript
    if [ "$#" -eq 1 ] && [ "$1" = --local ]; then
        cp -- "$(dirname -- "$0")/releases/$version/ktiler.kwinscript" "$archive" ||
            fail "$M_NO_LOCAL_RELEASE"
    elif [ "$#" -eq 0 ]; then
        need curl
        curl -qfsSL --proto '=https' --connect-timeout 15 --max-time 120 -o "$archive" "$download_url" ||
            fail "$M_DOWNLOAD_FAILED"
    else
        fail "$M_USAGE"
    fi
    printf '%s  %s\n' "$archive_sha256" "$archive" | sha256sum --check --status ||
        fail "$M_CHECKSUM_MISMATCH"

    # Let KPackage unpack and validate the archive without touching the live package or session bus.
    staged_root=$temporary/staged
    mkdir -p -- "$staged_root"
    DBUS_SESSION_BUS_ADDRESS=unix:path="$temporary/no-session-bus" \
        kpackagetool6 --type=KWin/Script --packageroot "$staged_root" --install "$archive" >/dev/null ||
        fail "$M_KPACKAGE_UNPACK_FAILED"
    candidate=$staged_root/ktiler
    [ -f "$candidate/contents/images/ktiler-icon.png" ] &&
        [ -f "$candidate/contents/ui/org.ktiler.Settings.desktop" ] || fail "$M_MISSING_ASSETS"

    action=--install
    live_upgrade=false
    replacing=false
    [ ! -L "$installed" ] || fail "$(fmt "$M_REFUSE_SYMLINK" "$installed")"
    if [ -e "$installed" ]; then
        [ -d "$installed" ] || fail "$(fmt "$M_NOT_PACKAGE_DIR" "$installed")"
        if diff -qr --no-dereference -- "$installed" "$candidate" >/dev/null; then
            action=
        else
            [ "$?" -eq 1 ] || fail "$M_COMPARE_FAILED"
            check_upgrade
            action=--upgrade
        fi
    elif has_system_package; then
        fail "$M_SYSTEM_PACKAGE"
    fi

    backup_root=$XDG_STATE_HOME/ktiler/backups
    mkdir -p -- "$backup_root"
    backup=$(mktemp -d "$backup_root/web-XXXXXXXX") || fail "$M_NO_BACKUP_DIR"
    for source in "$installed" "$icon" "$launcher" "$XDG_CONFIG_HOME/kwinrc" "$XDG_CONFIG_HOME/kglobalshortcutsrc" \
        "$XDG_DATA_HOME/ktiler/tray.py" "$XDG_CONFIG_HOME/autostart/org.ktiler.Tray.desktop"; do
        if [ -e "$source" ] || [ -L "$source" ]; then cp -pPR -- "$source" "$backup/"; fi
    done
    printf '%s\n' "$(fmt "$M_BACKUP_LINE" "$backup")"

    if [ "$live_upgrade" = true ]; then
        [ ! -L "$installed" ] && [ -d "$backup/ktiler" ] && [ ! -L "$backup/ktiler" ] ||
            fail "$M_PACKAGE_CHANGED"
        run_setup --stop-for-upgrade "$temporary/restart"
        replacing=true
    elif [ "$action" = --install ]; then
        prepare_fresh_install
    fi
    if [ -n "$action" ]; then
        mkdir -p -- "$package_root"
        if ! kpackagetool6 --type=KWin/Script --packageroot "$package_root" "$action" "$candidate" >"$temporary/package.log" 2>&1; then
            cat "$temporary/package.log" >&2
            if [ "$action" = --upgrade ] && [ "$live_upgrade" = false ] && [ ! -e "$installed" ] && [ ! -L "$installed" ]; then
                if cp -pPR -- "$backup/ktiler" "$installed"; then
                    printf '%s\n' "$M_RESTORED_PREV_PKG" >&2
                fi
            fi
            fail "$(fmt "$M_KPACKAGE_FAILED" "$backup")"
        fi
        if [ "$live_upgrade" = true ]; then
            diff -qr --no-dereference -- "$installed" "$candidate" >/dev/null ||
                fail "$M_VERIFY_MATCH_FAILED"
        fi
    fi
    mkdir -p -- "$theme/256x256/apps" "$XDG_DATA_HOME/applications"
    install -m 644 -- "$candidate/contents/images/ktiler-icon.png" "$icon"
    install -m 644 -- "$candidate/contents/ui/org.ktiler.Settings.desktop" "$launcher"
    install_locales
    touch -- "$theme"
    printf '%s\n' "$(fmt "$M_INSTALLED_SUMMARY" "$version")"
    if [ "$live_upgrade" = true ]; then
        # Keep the existing tray and its autostart preference until commit.
        run_setup "$backup" "$temporary/restart"
        install_tray
    else
        install_tray
        setup_desktop "$backup"
    fi
}

main "$@"
