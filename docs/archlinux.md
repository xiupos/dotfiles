# \#archlinuxinstallbatte メモ

## install

archinstall

- disk: btrfs on LUKS + LVM, snapper (root, home; timeline/cleanup timers)
- boot: systemd-boot + UKI, mkinitcpio (`encrypt lvm2`)
- swap: zram-generator
- desktop: gnome, gdm
- audio: pipewire
- graphics: all open-source drivers (intel, amd, nouveau)
- network: networkmanager, iwd, bluez (enabled)
- misc: hostname, locale, keymap, timesyncd, mirrorlist, `sudoers.d/00_$USER`
- packages: git vim nano htop wget openssh smartmontools

## sudo without password

```bash
echo '%wheel ALL=(ALL:ALL) NOPASSWD: ALL' | sudo tee -a /etc/sudoers
```

## multilib

```bash
sudo sed -i '/^#\[multilib\]/,/^#Include/s/^#//' /etc/pacman.conf
sudo pacman -Syu
```

## paru

```bash
git clone https://aur.archlinux.org/paru-bin.git && cd paru-bin && makepkg -si && cd .. && rm -rf paru-bin
paru --gendb
```

- own PKGBUILDs in `pkgbuilds/`: `paru -S <name>` (set in `paru.conf`)

## zram

[Zram - ArchWiki](https://wiki.archlinux.jp/index.php/Zram)

```bash
printf '[zram0]\nzram-size = ram * 2\n' | sudo tee /etc/systemd/zram-generator.conf
```

## thinkpad

```bash
# lid close: ignore
sudo sed -i 's/^#\?HandleLidSwitch=.*/HandleLidSwitch=ignore/' /etc/systemd/logind.conf
```

## firmware

[fwupd - ArchWiki](https://wiki.archlinux.org/title/Fwupd)

```bash
paru -S gnome-firmware
sudo systemctl enable --now fwupd-refresh.timer
```

- firmware update: `sudo fwupdmgr update`

## power profiles

```bash
paru -S tuned-ppd
sudo systemctl enable --now tuned tuned-ppd
```

## Network

```bash
# nfs
paru -S nfs-utils
```

## tailscale

```bash
paru -S tailscale
sudo systemctl enable --now tailscaled
sudo tailscale login

sudo systemctl enable --now systemd-resolved
# https://tailscale.com/kb/1188/linux-dns#networkmanager--systemd-resolved
sudo ln -sf /run/systemd/resolve/stub-resolv.conf /etc/resolv.conf
sudo systemctl restart systemd-resolved
sudo systemctl restart NetworkManager
sudo systemctl restart tailscaled
```

## printer

```bash
# generic drivers
paru -S foomatic-db foomatic-db-engine foomatic-db-ppds

# print to pdf
paru -S cups-pdf

# network printers
paru -S cups-browsed

sudo systemctl enable --now cups avahi-daemon cups-browsed
sudo usermod -aG printadmin $USER

# let avahi publish mDNS, resolved only resolves .local
sudo mkdir -p /etc/systemd/resolved.conf.d
printf '[Resolve]\nMulticastDNS=resolve\n' | sudo tee /etc/systemd/resolved.conf.d/mdns.conf
sudo systemctl restart systemd-resolved avahi-daemon
```

## scanner

```bash
# driverless (eSCL/WSD) network scanner
paru -S sane-airscan simple-scan
```

## docker

```bash
paru -S docker docker-compose docker-buildx
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

## nix

```bash
paru -S nix
echo 'experimental-features = nix-command flakes' | sudo tee -a /etc/nix/nix.conf
sudo systemctl enable --now nix-daemon
```

## yubikey

```bash
paru -S yubikey-manager yubico-authenticator pcsc-tools
sudo systemctl enable --now pcscd.socket
```

reboot

## fonts

```bash
paru -S noto-fonts-extra noto-fonts-cjk noto-fonts-emoji
paru -S tex-gyre-fonts tex-gyre-math-fonts
```

- [Juisee](https://github.com/yuru7/juisee): chezmoi external

## gnome extensions (1)

```bash
paru -S \
  gnome-browser-connector \
  gnome-shell-extensions \
  gnome-shell-extension-appindicator \
  gnome-shell-extension-gnome-ui-tune-git \
  gnome-shell-extension-gsconnect \
  gnome-shell-extension-kimpanel-git \
  gnome-shell-extension-legacy-theme-auto-switcher-git \
  gnome-shell-extension-nightthemeswitcher \
  gnome-shell-extension-space-bar-git \
  gnome-shell-extension-battery-health-charging-git
```

- battery health charging: run the extension's installer (polkit rule)

## gdm

```bash
paru -S gdm-settings

# same display scale as the session; rerun after changing displays
sudo cp ~/.config/monitors.xml /var/lib/gdm/seat0/config/
sudo chown --reference=/var/lib/gdm/seat0/config /var/lib/gdm/seat0/config/monitors.xml
```

- the greeter runs as the dynamic user `gdm-greeter`, whose config dir is `/var/lib/gdm/seat0/config`, not `/var/lib/gdm/.config`

## im

```bash
paru -S fcitx5-im fcitx5-skk

mkdir -p ~/.config/environment.d
printf '%s\n' GTK_IM_MODULE=fcitx QT_IM_MODULE=fcitx 'QT_IM_MODULES="wayland;fcitx;ibus"' XMODIFIERS=@im=fcitx \
  > ~/.config/environment.d/10-fcitx.conf
```

- show all input sources: chezmoi (dconf)

## browser and editor

```bash
paru -S adw-gtk-theme
paru -S google-chrome brave-bin visual-studio-code-bin
```

login [github](https://github.com/)

- Tweaks: Appearance -> Legacy Applications `Adw-gtk3`

## terminals

```bash
paru -S zsh tmux foot
paru -S rsync meson

# yazi/fzf previews of videos, PDFs
paru -S ffmpeg imagemagick poppler

chsh -s $(which zsh)
```

- zsh plugins: antidote (chezmoi), cloned on first start
- starship, neovim: mise
- foot server: `~/.config/autostart/foot-server.desktop`

## dotfiles

```bash
paru -S chezmoi mise xclip
chezmoi init --apply xiupos
```

- `mise install`, gcr-ssh-agent: chezmoi
- cli tools (gh, pandoc, ...): mise
- switch to ssh after [GitHub](#github): `chezmoi git -- remote set-url origin git@github.com:xiupos/dotfiles.git`

reopen chrome

## gnome extentions (2)

- at `~/.local/share/gnome-shell/extentions`
  - `attention-focus@local`: focus instead of "is ready"
  - `overview-ime-focus@local`: IME types into Overview search
  - `quake-terminal@local`: F12 drops down `footclient`

## disk cleanup

```bash
# snapper retention
sudo sed -i -e 's/^TIMELINE_LIMIT_MONTHLY=.*/TIMELINE_LIMIT_MONTHLY="2"/' -e 's/^TIMELINE_LIMIT_YEARLY=.*/TIMELINE_LIMIT_YEARLY="0"/' /etc/snapper/configs/{root,home}
# pacman cache
sudo pacman -S pacman-contrib
sudo systemctl enable --now paccache.timer
# nix, uv, npm, julia (user units in dotfiles)
systemctl --user start nix-gc.timer cache-cleanup.timer
# occasionally
sudo btrfs balance start -dusage=50 -musage=50 /
```

## GitHub

```bash
ssh-keygen -t ed25519 -C "me@xiupos.net"
cat ~/.ssh/id_ed25519.pub | pbcopy
```

register the public key to [github](https://github.com/settings/ssh/new)

```bash
# test the key
# ssh-keygen -R github.com
ssh git@github.com
```

logout & login

## apps

```bash
paru -S discord steam obsidian syncthing
paru -Rc gnome-tour gnome-software epiphany yelp
systemctl --user enable --now syncthing

paru -S illust-shelf-git refdir-git heplio-git
# setup syncthing dirs
```

## keybase

```bash
paru -S keybase-bin
```

## uxplay

```bash
paru -S uxplay

# enabled by chezmoi (~/.config/systemd/user/uxplay.service)
systemctl --user start uxplay
```

password: `pw` in `~/.config/uxplayrc`

## hdmi capture

```bash
paru -S zenity mpv
```

- `hdmi-view`: view a USB HDMI capture

## texlive

see [texlive](texlive.md)

## vrchat

install via [steam](#apps); see [vrc.md](vrc.md)

## Xtool

- download latest `Xcode_xx.x.xip` from [developer.apple.com](https://developer.apple.com/download/all/?q=Xcode) (signin required)

```bash
paru -S xtool
xtool sdk install ~/Downloads/Xcode_xx.x.xip
```

## Cider

see [taproom.cider.sh](https://taproom.cider.sh/downloads)
