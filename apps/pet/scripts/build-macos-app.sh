#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PET_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$PET_DIR/../.." && pwd)"
APP_BUNDLE="$PET_DIR/dist/LumiPet.app"

rm -rf "$APP_BUNDLE"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources/ui"

# 1. Copy compiled Vite React UI into Contents/Resources/ui
cp -R "$PET_DIR/dist-ui/"* "$APP_BUNDLE/Contents/Resources/ui/"

# 2. Generate macOS AppIcon.icns from Lumi Chika avatar
ICONSET_DIR="/tmp/LumiPet.iconset"
rm -rf "$ICONSET_DIR"
mkdir -p "$ICONSET_DIR"
AVATAR="$REPO_ROOT/assets/mascot/lumi-avatar.png"
for size in 16 32 128 256 512; do
  sips -z $size $size "$AVATAR" --out "$ICONSET_DIR/icon_${size}x${size}.png" >/dev/null 2>&1
  double=$((size * 2))
  sips -z $double $double "$AVATAR" --out "$ICONSET_DIR/icon_${size}x${size}@2x.png" >/dev/null 2>&1
done
iconutil -c icns "$ICONSET_DIR" -o "$APP_BUNDLE/Contents/Resources/AppIcon.icns" || true

# 3. Write Info.plist (LSUIElement = true -> Floating Desktop Pet + Menu Bar Icon)
cat > "$APP_BUNDLE/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDisplayName</key>
  <string>Lumi Pet</string>
  <key>CFBundleExecutable</key>
  <string>LumiPet</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>dev.panda-f.lumi-pet</string>
  <key>CFBundleName</key>
  <string>LumiPet</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.2.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

# 4. Compile Swift 6 Native AppKit + WebKit Host
/usr/bin/swiftc \
  -O \
  -module-cache-path /tmp/swift-cache \
  -framework AppKit \
  -framework WebKit \
  "$PET_DIR/macos/LumiPetHost.swift" \
  -o "$APP_BUNDLE/Contents/MacOS/LumiPet"

codesign --force --deep --sign - "$APP_BUNDLE" >/dev/null 2>&1 || true
echo "✓ Built standalone macOS Desktop Pet -> $APP_BUNDLE"
