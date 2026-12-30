ARG IMAGE=debian:13-slim
ARG PARENT=base

# neon already ships the full desktop. Compile test-only clients against an
# older Qt 6 / KF6 ABI, then run them with neon's unmodified runtime libraries.
FROM debian:13-slim AS helpers
RUN apt-get -o Acquire::Retries=3 update \
 && DEBIAN_FRONTEND=noninteractive apt-get -o Acquire::Retries=3 install -y --no-install-recommends \
    cmake g++ make pkg-config gettext libwayland-dev qt6-base-dev qt6-tools-dev \
    libkf6config-dev libkf6configwidgets-dev libkf6coreaddons-dev libkf6i18n-dev
COPY --from=native . /src
RUN cmake -S /src -B /build -DKTILER_BUILD_HARNESS=ON \
 && cmake --build /build --parallel 2

FROM ${IMAGE} AS base
USER root

FROM base AS with-helpers
COPY --from=helpers /build/branding /build/harness /opt/ktiler-tests/
ENV KTILER_TEST_BIN=/opt/ktiler-tests

FROM ${PARENT}

ARG RECIPE=apt
COPY packages/${RECIPE}.sh /tmp/packages.sh
RUN sh -e /tmp/packages.sh

# Docker's default capabilities exclude CAP_SYS_NICE. Use an unprivileged
# copy of KWin and expose the distribution's Qt 6 D-Bus tool to the harness.
RUN set -e; mkdir -p /usr/local/bin; \
    install -m 755 /usr/bin/kwin_wayland /usr/local/bin/kwin_wayland; \
    if ! command -v qdbus6; then \
      for exe in /usr/bin/qdbus-qt6 /usr/lib*/qt6/bin/qdbus /usr/lib*/qt6/bin/qdbus6; do \
        if [ -x "$exe" ]; then ln -s "$exe" /usr/local/bin/qdbus6; break; fi; \
      done; \
    fi; \
    for exe in qdbus6 kpackagetool6 kwriteconfig6 busctl dbus-run-session plasmashell; do command -v "$exe"; done; \
    python3 -c 'from gi.repository import Gio'; \
    useradd --create-home tester
ENV HOME=/home/tester LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 LIBGL_ALWAYS_SOFTWARE=1
USER tester
ENTRYPOINT []
WORKDIR /work
