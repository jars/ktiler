<p>
  <a href="ktiler-logo-w-text.png#gh-light-mode-only"><img src="ktiler-logo-w-text.png" alt="ktiler" width="260"></a>
  <a href="ktiler-logo-w-text-dark.png#gh-dark-mode-only"><img src="ktiler-logo-w-text-dark.png" alt="ktiler" width="260"></a>
</p>

**[ktiler.org](https://ktiler.org)** — Try ktiler in your browser or find installation instructions.<br>
[Deutsch](https://ktiler.org/de/) · [Español](https://ktiler.org/es/) · [Português](https://ktiler.org/pt-br/) · [Français](https://ktiler.org/fr/) · [简体中文](https://ktiler.org/zh-cn/) · [日本語](https://ktiler.org/ja/) · [Polski](https://ktiler.org/pl/) · [Italiano](https://ktiler.org/it/) · [한국어](https://ktiler.org/ko/) · [Русский](https://ktiler.org/ru/) · [Svenska](https://ktiler.org/sv/)

# Automatic window tiling for KDE Plasma

Open a window and ktiler rearranges the others to make room. Close it and the
remaining windows fill the space. Keep the Plasma desktop you already use.

<!-- Regenerate with bun run generate:gallery; see docs/gallery.md for setup. -->
<p>
  <a href="ktiler-gallery-color.gif#gh-light-mode-only"><img src="ktiler-gallery-color.gif" alt="ktiler demo: keyboard shortcuts move a Terminal window between two displays and rearrange the surrounding tiles." width="520"></a>
  <a href="ktiler-gallery-dark.gif#gh-dark-mode-only"><img src="ktiler-gallery-dark.gif" alt="ktiler demo: keyboard shortcuts move a Terminal window between two displays and rearrange the surrounding tiles." width="520"></a>
</p>

- **Pick a layout for each monitor.** Arrange windows in splits, columns, or rows.
- **Give an app more room.** Drag the shared edge between two tiles and the neighboring windows adjust.
- **Move windows with the keyboard.** Use customizable shortcuts to focus, swap, or send windows to another monitor.

**Requires KDE Plasma 6.3 or newer in a Wayland session.** Kubuntu 26.04 LTS
meets both requirements out of the box. [Check other distributions and your
current session](https://ktiler.org/help#compatibility). The packaged KWin
script runs without Node.js or a compiler.

### KDE packages tested on Wayland

[![Debian 13](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=Debian%2013&label=Debian%2013)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![Ubuntu 26.04](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=Ubuntu%2026.04&label=Ubuntu%2026.04)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![Ubuntu 26.10](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=Ubuntu%2026.10&label=Ubuntu%2026.10)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![Fedora 45](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=Fedora%2045&label=Fedora%2045)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![Fedora Kinoite 45](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=Fedora%20Kinoite%2045&label=Fedora%20Kinoite%2045)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![KDE neon User](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=KDE%20neon%20User&label=KDE%20neon%20User)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![openSUSE Leap 16.0](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=openSUSE%20Leap%2016.0&label=openSUSE%20Leap%2016.0)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![openSUSE Leap 16.1](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=openSUSE%20Leap%2016.1&label=openSUSE%20Leap%2016.1)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![openSUSE Tumbleweed](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=openSUSE%20Tumbleweed&label=openSUSE%20Tumbleweed)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
[![Arch Linux](https://img.shields.io/github/check-runs/jars/ktiler/master?nameFilter=Arch%20Linux&label=Arch%20Linux)](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)

Each check runs the terminal installer and the standalone `.kwinscript` in
separate containers, then verifies that KWin tiles real Wayland windows.
Full desktop images are outside this coverage.
[See results by install method](https://ktiler.org/help/#compatibility) ·
[Reproduce a run or add a distribution](docs/compatibility.md)

[KWin documentation](kwin/README.md) ·
[Help improve translations](i18n/) ·
[Report an issue](https://github.com/jars/ktiler/issues) ·
[MIT license](LICENSE.md) ·
[Artwork credits](THIRD-PARTY.md)
