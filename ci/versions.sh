#!/bin/sh
# Query package owners without trying to launch a desktop before the tests.
set -eu
. /etc/os-release
printf 'os=%s %s\n' "$ID" "${VERSION_ID:-rolling}"
version() {
    path=/usr/bin/$2
    if command -v dpkg-query >/dev/null; then
        owner=$(dpkg-query -S "$path")
        value=$(dpkg-query -W -f='${Version}' "${owner%%:*}")
    elif command -v rpm >/dev/null; then
        value=$(rpm -qf --qf '%{VERSION}' "$path")
    else
        pkg=$(pacman -Qoq "$path")
        info=$(pacman -Q "$pkg")
        value=${info#* }
    fi
    value=${value#*:}
    value=${value%%[-+~]*}
    case "$value" in
        ""|*[!0-9.]*) echo "Unexpected $1 version: $value" >&2; exit 1 ;;
    esac
    printf '%s=%s\n' "$1" "$value"
}
version plasma plasmashell
version kwin kwin_wayland
version kpackage kpackagetool6
if [ "$ID" = neon ]; then
    qt=$(dpkg-query -W -f='${Version}' qt6-base)
    qt=${qt%%-*}
else
    qt=$(pkg-config --modversion Qt6Core)
fi
printf 'qt=%s\n' "$qt"
