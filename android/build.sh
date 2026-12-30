#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
ROOTW="$(cd "$ROOT" && pwd -W 2>/dev/null || echo "$ROOT")"
JAVA_HOME="${JAVA_HOME:-C:/btools/jdk-17.0.21+9}"
SDK="${ANDROID_HOME:-C:/Android/Sdk}"
BT="$SDK/build-tools/36.0.0"
PLATFORM="$SDK/platforms/android-36/android.jar"
BUILD="$ROOT/build"
BUILDW="$ROOTW/build"
VERSION="${VERSION:-1.3.9}"
VERSION_CODE="${VERSION_CODE:-10309}"
export JAVA_HOME
export PATH="$JAVA_HOME/bin:$PATH"

rm -rf "$BUILD"
mkdir -p "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$BUILD/out"

echo "== compile resources =="
"$BT/aapt2.exe" compile --dir "$ROOTW/res" -o "$BUILDW/res.zip"

echo "== link resources + assets =="
"$BT/aapt2.exe" link \
  -o "$BUILDW/base.apk" \
  -I "$PLATFORM" \
  --manifest "$ROOTW/AndroidManifest.xml" \
  --java "$BUILDW/gen" \
  -A "$ROOTW/assets" \
  --min-sdk-version 26 \
  --target-sdk-version 36 \
  --version-code "$VERSION_CODE" \
  --version-name "$VERSION" \
  "$BUILDW/res.zip"

echo "== compile java =="
"$JAVA_HOME/bin/javac.exe" -source 8 -target 8 -Xlint:-options \
  -bootclasspath "$PLATFORM" -classpath "$BT/core-lambda-stubs.jar;$PLATFORM" \
  -d "$BUILDW/classes" \
  "$ROOTW/java/com/zuzo/mobile/MainActivity.java" \
  "$ROOTW/java/com/zuzo/mobile/ZuzoFileProvider.java"

echo "== package classes jar =="
python - "$BUILDW/classes" "$BUILDW/classes.jar" <<'PY'
import sys, os, zipfile
root, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for base, _, files in os.walk(root):
        for f in files:
            if f.endswith('.class'):
                p = os.path.join(base, f)
                z.write(p, os.path.relpath(p, root).replace(os.sep, '/'))
PY

echo "== dex =="
"$BT/d8.bat" --min-api 26 --output "$BUILDW/dex" "$BUILDW/classes.jar"

echo "== package dex =="
python - "$BUILDW/base.apk" "$BUILDW/dex/classes.dex" <<'PY'
import sys, zipfile
apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(dex, 'classes.dex')
PY

echo "== align =="
"$BT/zipalign.exe" -f 4 "$BUILDW/base.apk" "$BUILDW/aligned.apk"

echo "== sign =="
KS="${KEYSTORE:-$ROOTW/zuzo-release.keystore}"
KEY_ALIAS="${KEY_ALIAS:-zuzo}"
if [ -f "$ROOT/keystore.properties" ]; then
  while IFS='=' read -r k v; do
    case "$k" in
      storePassword) KS_PASS="${KS_PASS:-$v}" ;;
      keyPassword) KEY_PASS="${KEY_PASS:-$v}" ;;
      keyAlias) KEY_ALIAS="${KEY_ALIAS:-$v}" ;;
    esac
  done < "$ROOT/keystore.properties"
fi
if [ -z "${KS_PASS:-}" ] || [ ! -f "$KS" ]; then
  echo "Missing signing key or password: create android/keystore.properties or set KEYSTORE, KS_PASS and KEY_ALIAS." >&2
  exit 1
fi
"$BT/apksigner.bat" sign \
  --ks "$KS" --ks-pass "pass:$KS_PASS" --key-pass "pass:${KEY_PASS:-$KS_PASS}" --ks-key-alias "$KEY_ALIAS" \
  --out "$BUILDW/out/Zuzo-Android-$VERSION.apk" "$BUILDW/aligned.apk"

echo "== verify =="
"$BT/apksigner.bat" verify --verbose "$BUILDW/out/Zuzo-Android-$VERSION.apk" | head -8
"$BT/aapt2.exe" dump badging "$BUILDW/out/Zuzo-Android-$VERSION.apk" | head -8
ls -lh "$BUILD/out/Zuzo-Android-$VERSION.apk"
