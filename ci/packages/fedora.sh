dnf -y --setopt=install_weak_deps=False install \
    cmake gcc-c++ make pkgconf-pkg-config zip gettext diffutils findutils which shadow-utils \
    glibc-langpack-en dejavu-sans-fonts dbus-daemon dbus-tools systemd python3 python3-gobject \
    kwin plasma-workspace plasma-integration plasma-breeze plasma-breeze-qt6 kf6-kpackage kf6-kconfig \
    kf6-kconfig-devel kf6-kconfigwidgets-devel kf6-kcoreaddons-devel kf6-ki18n-devel \
    qt6-qtbase-devel qt6-qttools qt6-qttools-devel qt6-qtwayland wayland-devel mesa-dri-drivers
dnf clean all
