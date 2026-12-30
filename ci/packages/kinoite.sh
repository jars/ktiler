# Layer test dependencies into the disposable build image only. Keep the KDE
# runtime shipped in the Fedora Kinoite image and do not install a desktop.
set --
for pkg in cmake gcc-c++ make pkgconf-pkg-config zip gettext diffutils findutils \
    glibc-langpack-en dejavu-sans-fonts dbus-daemon dbus-tools python3-gobject \
    kf6-kconfig-devel kf6-kconfigwidgets-devel kf6-kcoreaddons-devel kf6-ki18n-devel \
    qt6-qtbase-devel qt6-qttools qt6-qttools-devel wayland-devel; do
    rpm -q --quiet "$pkg" || set -- "$@" "$pkg"
done
if [ "$#" -gt 0 ]; then rpm-ostree install "$@"; fi
mkdir -p /var/home /var/usrlocal
