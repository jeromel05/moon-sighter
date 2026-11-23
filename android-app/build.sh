#!/bin/zsh
# Rebuild the Android app from ../index.html and copy it to ../Moon-spots.apk
# (the district data in www/tiles is reused). Install over the old app on the phone: same release key (~/.android/moonspots-release.jks), so downloaded data stays.
set -e
cd "$(dirname "$0")"
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home ANDROID_HOME=$HOME/Library/Android/sdk
cp ../index.html www/index.html
npx cap sync android
(cd android && ./gradlew assembleRelease -q)
cp android/app/build/outputs/apk/release/app-release.apk ../Moon-spots.apk
echo "Built ../Moon-spots.apk"
