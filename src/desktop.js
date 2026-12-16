// OpenRC tries to mount proc and tmpfs. The browser runtime has already
// mounted its virtual devices. Start only the services needed for this session.
export const launch = String.raw`
export PATH=/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin
mkdir -p /run/dbus /run/user/1000 /etc/X11/xorg.conf.d
chown user:user /run/user/1000
chmod 700 /run/user/1000
dbus-uuidgen --ensure
dbus-daemon --system --fork
cat >/etc/X11/xorg.conf.d/90-shaughvm.conf <<'X11'
Section "ServerFlags"
  Option "AutoAddDevices" "false"
EndSection
Section "InputDevice"
  Identifier "Input0"
  Driver "evdev"
  Option "Device" "/dev/input/event0"
  Option "CoreKeyboard" "true"
EndSection
Section "InputDevice"
  Identifier "Input1"
  Driver "evdev"
  Option "Device" "/dev/input/event1"
  Option "CorePointer" "true"
EndSection
Section "Device"
  Identifier "Graphics"
  Driver "modesetting"
  Option "AccelMethod" "none"
EndSection
Section "Screen"
  Identifier "Desktop"
  Device "Graphics"
EndSection
Section "ServerLayout"
  Identifier "ShaughVM"
  Screen "Desktop"
  InputDevice "Input0"
  InputDevice "Input1"
EndSection
X11
export DISPLAY=:0
Xorg :0 vt7 -noreset -nolisten tcp -extension GLX &
server=$!
for i in $(seq 1 60); do
  xrandr --current >/dev/null 2>&1 && break
  sleep .3
done
su user -c 'export PATH=/usr/local/bin:/usr/bin:/bin HOME=/home/user DISPLAY=:0 XDG_RUNTIME_DIR=/run/user/1000 NO_AT_BRIDGE=1 GSETTINGS_BACKEND=memory GIO_USE_VFS=local; cd /home/user/Projects; xsetroot -solid "#070984"; exec dbus-run-session -- i3'
kill "$server" 2>/dev/null
`
