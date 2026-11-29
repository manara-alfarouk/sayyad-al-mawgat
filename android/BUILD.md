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
export KEYSTORE_PASS='...'          # كلمة سر المفتاح، مش مكتوبة في أي ملف هنا
./build.sh /path/to/android-sdk /path/to/jdk
```

أو بدل المتغير: حط كلمة السر في `android/keystore/keystore.properties` بالشكل ده
(الملف ده مش متتبَّع في git):

```
storePassword=...
```

هتلاقي الملف في `build/sayyad-al-mawgat-1.0.apk`.

## مهم: مفتاح التوقيع

مفتاح التوقيع (`sayyad-release.jks`) **مش موجود في المستودع ده**، لأنه مستودع عام
وأي حد يقدر يشوفه. المفتاح محفوظ في مستودع خاص اسمه `sayyad-al-mawgat-keys`
(واسم الملف جواه `sayyad-release.jks`، والـ alias بتاعه `sayyad`).
حطّه في `android/keystore/sayyad-release.jks` قبل البناء.

**قاعدة ثابتة: كلمة سر المفتاح عمرها ما تتكتب في أي ملف في المستودع ده** — لا في
السكربت ولا في الوثائق ولا في الكوميتات. بتتقرا من `KEYSTORE_PASS` أو من
`keystore.properties` اللي مش متتبَّع.

لو المفتاح ده ضاع، أي تحديث جديد مش هيتثبت فوق التطبيق القديم على التليفون،
وهيحتاج يمسح التطبيق الأول. فخليه في مكانين على الأقل.
