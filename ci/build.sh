#!/bin/sh
# Run from the checkout root. The optional digest pins the image selected
# by the weekly planner, even if the registry retags it before this build.
set -eu
image=$1
recipe=$2
digest=${3:-}
parent=base
if [ "$recipe" = neon ]; then parent=with-helpers; fi
exec docker build --pull --build-context native=test/native \
    --build-arg "IMAGE=$image${digest:+@$digest}" --build-arg "RECIPE=$recipe" \
    --build-arg "PARENT=$parent" -t ktiler-test ci
