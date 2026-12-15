#!/usr/bin/env bash
set -euo pipefail

# SwishFish: The Plane Game — Zero-Bloat Fire OS / Android APK Builder
# Compiles directly with Android SDK (aapt2 + javac + d8 + zipalign + apksigner)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
APP_MAIN="$SCRIPT_DIR/app/src/main"
BUILD_DIR="$SCRIPT_DIR/build"
WWW_DIR="$APP_MAIN/assets/www"

ANDROID_SDK="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="$ANDROID_SDK/build-tools/35.0.0"
PLATFORM_JAR="$ANDROID_SDK/platforms/android-34/android.jar"

KEYSTORE_PATH="${SWISHFISH_KEYSTORE:-$BUILD_DIR/swishfish-release.jks}"
KEY_ALIAS="${SWISHFISH_KEY_ALIAS:-swishfish}"
KEY_PASS="${SWISHFISH_KEY_PASS:-SwishFishPlaneGame2026!}"
OUT_APK="${1:-$BUILD_DIR/SwishFish-v1.0.0-fireos.apk}"

echo "==> Preparing clean build directories..."
rm -rf "$BUILD_DIR/compiled-res" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex" "$BUILD_DIR/unsigned.apk" "$BUILD_DIR/aligned.apk"
mkdir -p "$BUILD_DIR/compiled-res" "$BUILD_DIR/gen" "$BUILD_DIR/classes" "$BUILD_DIR/dex"

echo "==> Syncing offline fallback web assets into android/app/src/main/assets/www..."
rm -rf "$WWW_DIR"
mkdir -p "$WWW_DIR"
cp "$REPO_ROOT/index.html" "$REPO_ROOT/styles.css" "$REPO_ROOT/manifest.json" "$REPO_ROOT/sw.js" "$REPO_ROOT/privacy.html" "$WWW_DIR/"
cp -R "$REPO_ROOT/src" "$WWW_DIR/src"
cp -R "$REPO_ROOT/assets" "$WWW_DIR/assets"

# Trim redundant .png fallback duplicates + unused web-install icons and downsample oversized offline WAVs
python3 - "$WWW_DIR" <<'PY'
import os, sys, wave, struct

www = sys.argv[1]
art_root = os.path.join(www, 'assets', 'art')
removed = 0
for dirpath, _, filenames in os.walk(art_root):
    names = set(filenames)
    for fn in filenames:
        if fn.endswith('.png') and (fn[:-4] + '.webp') in names:
            os.remove(os.path.join(dirpath, fn))
            removed += 1

for unused in [
    'assets/icons/icon-512.png',
    'assets/icons/icon-192.png',
    'assets/icons/apple-touch-icon.png',
    'assets/art/title-logo.webp',
]:
    p = os.path.join(www, unused)
    if os.path.exists(p):
        os.remove(p)
        removed += 1

# Downsample huge uncompressed PCM WAVs (>250KB) in the offline bundle to crisp 22050Hz mono 16-bit WAV
audio_dir = os.path.join(www, 'assets', 'audio')
wav_saved = 0
for fn in os.listdir(audio_dir):
    if not fn.lower().endswith('.wav'):
        continue
    fp = os.path.join(audio_dir, fn)
    orig_size = os.path.getsize(fp)
    if orig_size < 250_000:
        continue
    try:
        with wave.open(fp, 'rb') as w:
            nch, sw, fr, nframes = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
            if sw != 2:
                continue
            raw = w.readframes(nframes)
        samples = struct.unpack(f'<{len(raw)//2}h', raw)
        if nch == 2:
            mono = [(samples[i] + samples[i+1]) >> 1 for i in range(0, len(samples) - 1, 2)]
        else:
            mono = list(samples)
        step = max(1, round(fr / 22050))
        out_samples = mono[::step]
        new_fr = max(8000, fr // step)
        with wave.open(fp, 'wb') as out:
            out.setnchannels(1)
            out.setsampwidth(2)
            out.setframerate(new_fr)
            out.writeframes(struct.pack(f'<{len(out_samples)}h', *out_samples))
        wav_saved += orig_size - os.path.getsize(fp)
    except Exception:
        pass

print(f"    Trimmed {removed} redundant files; saved {wav_saved // 1024} KB on offline WAVs")
PY

echo "==> Compiling Android resources with aapt2..."
"$BUILD_TOOLS/aapt2" compile --dir "$APP_MAIN/res" -o "$BUILD_DIR/compiled-res/res.zip"

echo "==> Linking resources and bundling offline assets..."
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD_DIR/unsigned.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$APP_MAIN/AndroidManifest.xml" \
  -A "$APP_MAIN/assets" \
  --java "$BUILD_DIR/gen" \
  --min-sdk-version 23 \
  --target-sdk-version 34 \
  "$BUILD_DIR/compiled-res/res.zip"

echo "==> Compiling Java sources (--release 8 for Fire OS 6/7/8 compatibility)..."
javac \
  --release 8 \
  -classpath "$PLATFORM_JAR" \
  -d "$BUILD_DIR/classes" \
  "$APP_MAIN/java/com/swishfish/planegame/MainActivity.java" \
  "$BUILD_DIR/gen/com/swishfish/planegame/R.java"

echo "==> Converting bytecode to DEX (min-api 23)..."
CLASS_FILES=()
while IFS= read -r -d '' f; do
  CLASS_FILES+=("$f")
done < <(find "$BUILD_DIR/classes" -name '*.class' -print0)

"$BUILD_TOOLS/d8" \
  --release \
  --min-api 23 \
  --lib "$PLATFORM_JAR" \
  --output "$BUILD_DIR/dex" \
  "${CLASS_FILES[@]}"

echo "==> Injecting classes.dex into APK..."
(cd "$BUILD_DIR/dex" && zip -q -u "$BUILD_DIR/unsigned.apk" classes.dex)

echo "==> Aligning APK with zipalign..."
"$BUILD_TOOLS/zipalign" -f -p 4 "$BUILD_DIR/unsigned.apk" "$BUILD_DIR/aligned.apk"

if [ ! -f "$KEYSTORE_PATH" ]; then
  echo "==> Generating 2048-bit RSA release keystore at $KEYSTORE_PATH..."
  mkdir -p "$(dirname "$KEYSTORE_PATH")"
  keytool -genkeypair -v \
    -keystore "$KEYSTORE_PATH" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass "$KEY_PASS" \
    -keypass "$KEY_PASS" \
    -dname "CN=SwishFish Games, OU=Mobile, O=SwishFish, L=United States, S=US, C=US" >/dev/null 2>&1
fi

echo "==> Signing APK (v1 JAR + v2 APK Signature Scheme for Fire OS 6/7/8)..."
mkdir -p "$(dirname "$OUT_APK")"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE_PATH" \
  --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "pass:$KEY_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --out "$OUT_APK" \
  "$BUILD_DIR/aligned.apk"

echo "==> Verifying APK signature..."
"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_APK" | grep -E "Verified|Scheme"
ls -lh "$OUT_APK"
echo "==> Done! Signed Fire OS APK ready at: $OUT_APK"
