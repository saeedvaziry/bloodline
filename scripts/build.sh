#!/usr/bin/env bash
# Builds dist/Bloodline.app: the core, and each folder in plugins/ as a library.
# Needs an Apple silicon Mac, the Xcode command line tools, and mise, which gets Blood and Sparkle.
#   APP_VERSION            default: the one in packaging/Info.plist
#   BUILD_NUMBER           has to go up with each release, default 1
#   SIGN_IDENTITY          default: the Apple Development certificate, or ad-hoc if there is none
#   SPARKLE_PUBLIC_ED_KEY  turns updates on. Without it, the app does not look for new versions
set -euo pipefail
cd "$(dirname "$0")/.."

APP="dist/Bloodline.app"
RESOURCES="$APP/Contents/Resources"
FEED="https://github.com/saeedvaziry/bloodline/releases/latest/download/appcast.xml"
export MACOSX_DEPLOYMENT_TARGET=14.0

mise install
BLOOD="$(mise which blood)"
SPARKLE_DIR="$(mise where github:sparkle-project/Sparkle)"

mkdir -p build/plugins
"$BLOOD" build bloodline.main -o build/Bloodline
for folder in plugins/*/; do
    name="$(basename "$folder")"
    "$BLOOD" build "plugins/$name" --emit cdylib -o "build/plugins/$name.dylib"
done

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Frameworks" \
    "$RESOURCES/plugins" "$RESOURCES/kit" "$RESOURCES/agents" "$RESOURCES/licenses"
cp build/Bloodline "$APP/Contents/MacOS/"
PLIST="$APP/Contents/Info.plist"
cp packaging/Info.plist "$PLIST"
[[ -z "${APP_VERSION:-}" ]] || plutil -replace CFBundleShortVersionString -string "$APP_VERSION" "$PLIST"
plutil -replace CFBundleVersion -string "${BUILD_NUMBER:-1}" "$PLIST"
if [[ -n "${SPARKLE_PUBLIC_ED_KEY:-}" ]]; then
    plutil -insert SUFeedURL -string "$FEED" "$PLIST"
    plutil -insert SUPublicEDKey -string "$SPARKLE_PUBLIC_ED_KEY" "$PLIST"
    plutil -insert SUEnableAutomaticChecks -bool true "$PLIST"
fi
ditto "$SPARKLE_DIR/Sparkle.framework" "$APP/Contents/Frameworks/Sparkle.framework"
# Compiled from packaging/AppIcon.icon, which takes the full Xcode. After changing it, run:
#   xcrun actool packaging/AppIcon.icon --compile packaging --app-icon AppIcon --platform macosx \
#     --minimum-deployment-target 14.0 --output-partial-info-plist /dev/null
cp packaging/AppIcon.icns packaging/Assets.car "$RESOURCES/"
for folder in plugins/*/; do cp "build/plugins/$(basename "$folder").dylib" "$RESOURCES/plugins/"; done
for file in kit/*.blood; do [[ "$file" == *_tests.blood ]] || cp "$file" "$RESOURCES/kit/"; done
# For AI agents: our skill, with the source of every plugin here to learn from, and the skill that
# comes with this version of Blood.
SKILLS="$RESOURCES/agents/skills"
cp -R agents/ "$RESOURCES/agents/"
mkdir -p "$SKILLS/bloodline-plugin/examples"
for file in plugins/*/*.blood examples/*/*.blood; do
    [[ "$file" == */package.blood ]] || cp "$file" "$SKILLS/bloodline-plugin/examples/"
done
BLOOD="$(dirname "$(readlink -f "$BLOOD")")"
[[ -f "$BLOOD/share/skill/SKILL.md" ]] || BLOOD="$(dirname "$BLOOD")"
cp -R "$BLOOD/share/skill" "$SKILLS/blood"
cp "$BLOOD/LICENSE" "$SKILLS/blood/"
cp LICENSE "$RESOURCES/licenses/Bloodline.txt"
cp licenses/* "$RESOURCES/licenses/"
cp "$SPARKLE_DIR/LICENSE" "$RESOURCES/licenses/Sparkle.txt"

if [[ -z "${SIGN_IDENTITY:-}" ]]; then
    SIGN_IDENTITY="$(security find-identity -v -p codesigning | awk '/Apple Development/ { print $2; exit }')"
    SIGN_IDENTITY="${SIGN_IDENTITY:--}"
fi
# From the inside out. Apple only notarizes a hardened runtime, a Developer ID and a timestamp.
SIGN=(codesign --force --options runtime --sign "$SIGN_IDENTITY")
if [[ "$SIGN_IDENTITY" == "Developer ID"* ]]; then SIGN+=(--timestamp); else SIGN+=(--timestamp=none); fi
SPARKLE="$APP/Contents/Frameworks/Sparkle.framework"
"${SIGN[@]}" "$SPARKLE/Versions/B/XPCServices/Installer.xpc"
"${SIGN[@]}" --preserve-metadata=entitlements "$SPARKLE/Versions/B/XPCServices/Downloader.xpc"
"${SIGN[@]}" "$SPARKLE/Versions/B/Autoupdate" "$SPARKLE/Versions/B/Updater.app"
"${SIGN[@]}" "$SPARKLE"
"${SIGN[@]}" "$RESOURCES"/plugins/*.dylib
"${SIGN[@]}" --entitlements packaging/entitlements.plist "$APP"
codesign --verify --deep --strict "$APP"
echo "Built $APP"
