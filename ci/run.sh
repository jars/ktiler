#!/bin/sh
# From the checkout root, with npm ci and a matching dist/ already present.
set -eu
image=$1
case "$2" in
    versions) set -- sh ci/versions.sh ;;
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
