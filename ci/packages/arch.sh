pacman -Syu --noconfirm --needed gcc make cmake pkgconf zip gettext diffutils ttf-dejavu \
    python python-gobject dbus systemd kwin plasma-workspace plasma-integration breeze \
    kpackage kconfig kconfigwidgets kcoreaddons ki18n qt6-base qt6-tools qt6-wayland wayland mesa
pacman -Scc --noconfirm
sed -i 's/^#en_US.UTF-8/en_US.UTF-8/' /etc/locale.gen
locale-gen
