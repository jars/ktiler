#!/bin/sh
# From the checkout root, with npm ci and a matching dist/ already present.
set -eu
image=$1
suite=$2
case "$suite" in
    versions) set -- sh ci/versions.sh ;;
    unit) set -- node --test test/*.test.js ;;
    branding) set -- node scripts/test-branding.mjs ;;
    installer) set -- node scripts/test-web-install.mjs ;;
    kwin) set -- node scripts/test-kwin.mjs ;;
    terminal) set -- node scripts/test-kwin.mjs installer ;;
    direct) set -- node scripts/test-kwin.mjs direct ;;
    *) echo "Unknown suite: $2" >&2; exit 2 ;;
esac
set -- "$image" timeout 5m "$@"

# KWin 6.8 needs a software render device even with --virtual. Without
# udmabuf it can accept windows but fail to start the compositor and /Effects.
case "$suite" in
    kwin|terminal|direct)
        if [ -c /dev/udmabuf ]; then
            set -- --device=/dev/udmabuf:/dev/udmabuf:rw --group-add="$(stat -c %g /dev/udmabuf)" "$@"
        else
            echo "No /dev/udmabuf. KWin 6.8 needs it for software compositing." >&2
        fi ;;
esac

# Use the runner's Node and locked JS dependencies, with a fresh unprivileged
# container and no host display, bus, Docker socket or network for each suite.
exec docker run --rm --init --network none \
    --mount "type=bind,src=$PWD,dst=/work,readonly" \
    --mount "type=bind,src=$(readlink -f "$(command -v node)"),dst=/usr/local/bin/node,readonly" \
    "$@"
