#!/usr/bin/env bash
# بناء APK من غير Android Studio — بس بـ JDK + Android command line tools.
# الاستخدام:  ./build.sh /path/to/android-sdk /path/to/jdk
#
# كلمة سر المفتاح بتتقرا من مكانين، بالترتيب:
#   1) متغير البيئة KEYSTORE_PASS
#   2) ملف android/keystore/keystore.properties (مش متتبَّع في git)
# الكلمة **عمرها** ما تتكتب جوه أي ملف في المستودع.
set -e

SDK="${1:-/tmp/asdk}"
JDK="${2:-/tmp/jdk}"
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$PATH"

BT="$SDK/build-tools/34.0.0"
AJ="$SDK/platforms/android-34/android.jar"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="$HERE/build"
GAME="$HERE/../game"        # ملفات اللعبة (html/css/js)
APP="$HERE/app"
KS="$HERE/keystore/sayyad-release.jks"
KS_PROPS="$HERE/keystore/keystore.properties"

if [ ! -f "$KS" ]; then
  echo "مفيش مفتاح في $KS"
  echo "هاته من المستودع الخاص sayyad-al-mawgat-keys وحطه في android/keystore/."
  exit 1
fi

if [ -z "${KEYSTORE_PASS:-}" ] && [ -f "$KS_PROPS" ]; then
  KEYSTORE_PASS="$(sed -n 's/^storePassword=//p' "$KS_PROPS" | head -1)"
fi
if [ -z "${KEYSTORE_PASS:-}" ]; then
  echo "محتاج كلمة سر المفتاح: صدّرها في KEYSTORE_PASS أو حطها في android/keystore/keystore.properties"
  exit 1
fi
export KEYSTORE_PASS

rm -rf "$OUT"; mkdir -p "$OUT" "$APP/gen" "$APP/classes" "$APP/dex"

# ١) ناخد نسخة من ملفات اللعبة جوه التطبيق
rm -rf "$APP/assets"; mkdir -p "$APP/assets"
cp "$GAME"/index.html "$GAME"/style.css "$GAME"/game.js "$GAME"/manifest.json "$GAME"/sw.js "$APP/assets/"
cp -r "$GAME"/icons "$APP/assets/"

# ٢) الموارد
"$BT/aapt2" compile --dir "$APP/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/unsigned.apk" -I "$AJ" \
  --manifest "$APP/AndroidManifest.xml" "$OUT/res.zip" -A "$APP/assets" \
  --java "$APP/gen" --min-sdk-version 21 --target-sdk-version 34 \
  --version-code 1 --version-name 1.0

# ٣) الجافا
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AJ" -classpath "$AJ" \
  -d "$APP/classes" "$APP/gen/com/manara/sayyad/R.java" "$APP/java/com/manara/sayyad/MainActivity.java"
"$BT/d8" --lib "$AJ" --min-api 21 --output "$APP/dex" $(find "$APP/classes" -name '*.class')

# ٤) نحط الكود جوه الـ APK
(cd "$APP/dex" && zip -q -X "$OUT/unsigned.apk" classes.dex)

# ٥) التوقيع — الكلمة بتوصل من البيئة، مش من سطر الأوامر
"$BT/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass env:KEYSTORE_PASS \
  --key-pass env:KEYSTORE_PASS --ks-key-alias sayyad \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT/sayyad-al-mawgat-1.0.apk" "$OUT/aligned.apk"

"$BT/apksigner" verify "$OUT/sayyad-al-mawgat-1.0.apk"
echo "تم: $OUT/sayyad-al-mawgat-1.0.apk"
