# بناء التطبيق (APK) من جديد

التطبيق ده بسيط: شاشة أندرويد واحدة بتفتح ملفات اللعبة اللي جوه `assets/`
(الملفات دي بتتاخد أوتوماتيك من فولدر `../game` وقت البناء).

## اللي محتاجه على الكمبيوتر

1. **JDK 17** (جافا).
2. **Android command line tools** — مش محتاج Android Studio:
   - نزّل `commandlinetools-linux-*.zip` من `developer.android.com/studio#command-line-tools-only`
   - فك الضغط وشغّل:
     ```
     sdkmanager "platforms;android-34" "build-tools;34.0.0"
     ```

## البناء

```bash
./build.sh /path/to/android-sdk /path/to/jdk
```

هتلاقي الملف في `build/sayyad-al-mawgat-1.0.apk`.

## مهم: مفتاح التوقيع

مفتاح التوقيع (`sayyad-release.jks`) **مش موجود في المستودع ده**، لأنه مستودع عام
وأي حد يقدر يشوفه. المفتاح محفوظ في مستودع خاص اسمه `sayyad-al-mawgat-keys`
(واسم الملف جواه `sayyad-release.jks`، والـ alias بتاعه `sayyad`).

لو المفتاح ده ضاع، أي تحديث جديد مش هيتثبت فوق التطبيق القديم على التليفون،
وهيحتاج تمسح التطبيق الأول. فخليه في مكانين على الأقل.
