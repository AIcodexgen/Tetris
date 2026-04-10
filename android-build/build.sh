#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

ANDROID_SDK=/usr/lib/android-sdk
BUILD_TOOLS=$ANDROID_SDK/build-tools/29.0.3
DEX=$ANDROID_SDK/build-tools/debian/dx
ANDROID_JAR=$ANDROID_SDK/platforms/android-23/android.jar

AAPT=$BUILD_TOOLS/aapt
ZIPALIGN=$BUILD_TOOLS/zipalign

echo "==> Cleaning build output"
rm -rf gen out build_output
mkdir -p gen out build_output

echo "==> Compiling resources & generating R.java"
$AAPT package -f -m \
    -J gen/ \
    -M AndroidManifest.xml \
    -S res/ \
    -I "$ANDROID_JAR"

echo "==> Compiling Java"
javac -source 1.8 -target 1.8 \
    -bootclasspath "$ANDROID_JAR" \
    -classpath "$ANDROID_JAR" \
    -d out/ \
    gen/com/classic/tetris/R.java \
    src/com/classic/tetris/MainActivity.java

echo "==> Converting class files to DEX"
$DEX --dex --output=build_output/classes.dex out/

echo "==> Packaging resources and assets into APK"
$AAPT package -f \
    -M AndroidManifest.xml \
    -S res/ \
    -A assets/ \
    -I "$ANDROID_JAR" \
    -F build_output/tetris-unaligned.apk

echo "==> Adding classes.dex to APK"
cd build_output
$AAPT add tetris-unaligned.apk classes.dex
cd ..

echo "==> Zipaligning APK"
$ZIPALIGN -f 4 build_output/tetris-unaligned.apk build_output/tetris-unsigned.apk

echo "==> Creating debug keystore"
if [ ! -f debug.keystore ]; then
    keytool -genkeypair -v \
        -keystore debug.keystore \
        -alias androiddebugkey \
        -keyalg RSA -keysize 2048 -validity 10000 \
        -dname "CN=Android Debug,O=Android,C=US" \
        -storepass android -keypass android \
        -noprompt 2>&1
fi

echo "==> Signing APK"
jarsigner -verbose \
    -keystore debug.keystore \
    -storepass android -keypass android \
    -digestalg SHA1 \
    -sigalg SHA1withRSA \
    build_output/tetris-unsigned.apk androiddebugkey

echo "==> Copying final APK"
cp build_output/tetris-unsigned.apk ../tetris.apk

echo ""
echo "SUCCESS: tetris.apk is ready"
ls -lh ../tetris.apk
