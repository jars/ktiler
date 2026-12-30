#!/bin/sh
# From the checkout root, with npm ci and a matching dist/ already present.
set -eu
image=$1
case "$2" in
    versions)
        set -- sh -ec '
            . /etc/os-release
            version() {
                pkg=$(dpkg-query -W -f="\${Version}" "$1")
                pkg=${pkg#*:}
                printf "%s" "${pkg%%-*}"
            }
            printf "os=%s %s\n" "$ID" "$VERSION_ID"
            printf "plasma=%s\n" "$(version plasma-workspace)"
            printf "kwin=%s\n" "$(version kwin-wayland)"
            printf "qt=%s\n" "$(pkg-config --modversion Qt6Core)"
            printf "kpackage=%s\n" "$(version kpackagetool6)"
        ' ;;
    unit) set -- node --test test/*.test.js ;;
    branding) set -- node scripts/test-branding.mjs ;;
    installer) set -- node scripts/test-web-install.mjs ;;
    kwin) set -- node scripts/test-kwin.mjs ;;
    terminal) set -- node scripts/test-kwin.mjs installer ;;
    direct) set -- node scripts/test-kwin.mjs direct ;;
    *) echo "Unknown suite: $2" >&2; exit 2 ;;
esac

# Use the runner's Node and locked JS dependencies, with a fresh unprivileged
# container and no host display, bus, Docker socket or network for each suite.
exec docker run --rm --init --network none \
    --mount "type=bind,src=$PWD,dst=/work,readonly" \
    --mount "type=bind,src=$(readlink -f "$(command -v node)"),dst=/usr/local/bin/node,readonly" \
    "$image" timeout 5m "$@"
