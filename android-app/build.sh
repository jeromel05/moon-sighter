#!/bin/zsh
# Rebuild the Android app from src/ (via ../index.html) and copy it to ../Moon-spots.apk (to install on a phone) and
# ../Moon-spots.aab (the App Bundle to upload to Google Play; both signed with the release key, which Play uses as the upload key)
# (the district data in www/tiles is reused). Install over the old app on the phone: same release key (~/.android/moonspots-release.jks), so downloaded data stays.
#   ./build.sh            build only
#   ./build.sh --install  build, then install on the phone connected over USB or wireless debugging (adb)
set -e
cd "$(dirname "$0")"
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ANDROID_HOME=$HOME/Library/Android/sdk
node ../tools/build.js   # index.html from src/
cp ../index.html www/index.html
npx cap sync android
VC=$(git rev-list --count HEAD) VN=$(date +%Y.%m.%d)
(cd android && ./gradlew assembleRelease bundleRelease -q -Pvc=$VC -Pvn=$VN)
cp android/app/build/outputs/apk/release/app-release.apk ../Moon-spots.apk
cp android/app/build/outputs/bundle/release/app-release.aab ../Moon-spots.aab
echo "Built ../Moon-spots.apk and ../Moon-spots.aab (version $VN, code $VC)"
if [[ "$1" == --install ]]; then
  ADB=$ANDROID_HOME/platform-tools/adb
  dev=""; for d in $($ADB devices | awk 'NR > 1 && $2 == "device" { print $1 }'); do   # a real phone first, else an emulator
    if [[ $d != emulator-* ]]; then dev=$d; break; fi
    if [[ -z $dev ]]; then dev=$d; fi
  done
  if [[ -z "$dev" ]]; then
    echo "No phone found. Plug it in with USB debugging on, or pair it once over Wi-Fi (Developer options → Wireless debugging):"
    echo "  $ADB pair <ip:port> <code>   then   $ADB connect <ip:port>"
    exit 1
  fi
  $ADB -s "$dev" install -r ../Moon-spots.apk && echo "Installed on $dev (settings and downloaded districts are kept)"
fi
