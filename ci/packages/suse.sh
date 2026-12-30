ZYPP_SINGLE_RPMTRANS=1 zypper -n install --no-recommends \
    cmake gcc-c++ make pkg-config zip gettext-tools diffutils findutils shadow \
    glibc-locale dejavu-fonts dbus-1 systemd python3 python3-gobject \
    kwin6 plasma6-workspace plasma6-integration-plugin breeze6 kf6-kpackage kf6-kconfig \
    kf6-kconfig-devel kf6-kconfigwidgets-devel kf6-kcoreaddons-devel kf6-ki18n-devel \
    qt6-base-devel qt6-tools qt6-tools-devel qt6-uitools-devel qt6-wayland qt6-declarative-imports wayland-devel Mesa-dri
zypper clean --all
