apt-get -o Acquire::Retries=3 update \
 && DEBIAN_FRONTEND=noninteractive apt-get -o Acquire::Retries=3 install -y --no-install-recommends \
    cmake g++ make pkg-config zip gettext locales fonts-dejavu-core \
    dbus-daemon systemd python3 python3-gi gir1.2-glib-2.0 \
    kwin-wayland kwin-common plasma-workspace plasma-integration \
    kwin-style-breeze kde-style-breeze kpackagetool6 libkf6config-bin \
    libkf6config-dev libkf6configwidgets-dev libkf6coreaddons-dev libkf6i18n-dev \
    qt6-base-dev qt6-tools-dev qt6-wayland qdbus-qt6 libwayland-dev libgl1-mesa-dri \
    qml6-module-qtcore qml6-module-qtqml qml6-module-qtqml-models \
    qml6-module-qtqml-workerscript qml6-module-qtquick qml6-module-qt-labs-folderlistmodel \
 && rm -rf /var/lib/apt/lists/* \
 && localedef -i en_US -f UTF-8 en_US.UTF-8
