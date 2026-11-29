# بناء التطبيق (APK) من جديد

التطبيق بسيط: شاشة أندرويد واحدة (`MainActivity`) بتفتح ملفات اللعبة اللي جوه `assets/`،
والملفات دي بتتاخد أوتوماتيك من فولدر `../game` وقت البناء.

## اللي محتاجه على الكمبيوتر

1. **JDK 17**.
2. **Android command line tools** (مش محتاج Android Studio):
   نزّل `commandlinetools-linux-*.zip` من developer.android.com، وبعدين:
   ```
   sdkmanager "platforms;android-34" "build-tools;34.0.0"
   ```

## البناء

```bash
./build.sh /path/to/android-sdk /path/to/jdk
```

الملف بيطلع في `build/sayyad-al-mawgat-1.0.apk`.

## مهم: مفتاح التوقيع

مفتاح التوقيع (`sayyad-release.jks`) **مش في المستودع ده**، لأنه مستودع عام.
المفتاح محفوظ في مستودع خاص اسمه `sayyad-al-mawgat-keys` (alias: `sayyad`).

لو المفتاح ده ضاع، أي تحديث جديد مش هيتثبت فوق القديم على تليفونه،
وهيحتاج يمسح التطبيق الأول. خليه معاك في مكانين.

## حاجة تقنية

أحسن رقم محفوظ عن طريق جسر صغير بين الجافا والجافاسكريبت
(`MainActivity.Store` + `window.AndroidStore` في `game.js`)، مش عن طريق تخزين المتصفح،
عشان التخزين على `file://` مش مضمون في كل إصدارات WebView.
لما اللعبة بتشتغل من لينك (على النت) بتستخدم تخزين المتصفح تلقائيًا.
