# نطيرو — تطبيق Android

هذا تطبيق Android أصلي يستضيف لعبة نطيرو WebGL داخل WebView سريع ومسرّع عتادياً. لا يحتاج التطبيق إلى Electron وقت التشغيل.

## التشغيل على Android

- يفتح التطبيق اللعبة مباشرة.
- الأصول تُنسخ محلياً إلى APK أثناء البناء.
- WebViewAssetLoader يستخدم عنوان HTTPS محلياً مع تعطيل وصول الملفات المباشر.
- يدعم WebAssembly وGLB وDraco والصوت والخطوط والخرائط ووحدات ES.
- واجهة اللغة العربية والفرنسية متاحة من الإعدادات.
- طريقة التوجيه اختيار متبادل: الأسهم الكبيرة في مكان المقود أو المقود الأصلي؛ لا يظهر الاثنان معاً.
- يتم حفظ طريقة التوجيه على الجهاز، وتبقى دواسات الوقود والفرامل متاحة.
- الترجمة تُحمّل دون تعطيل بدء اللعبة.

## البناء

المتطلبات: JDK 17، Android SDK Platform 35، Build Tools، Gradle 8.11.1.

```bash
npm test
npm run verify
npm run mobile:verify
gradle --no-daemon -p mobile/android assembleDebug
```

ملف APK التجريبي:

`mobile/android/app/build/outputs/apk/debug/app-debug.apk`

## توقيع Release ثابت

يستخدم إصدار Release مفتاح JKS ثابتاً محفوظاً في GitHub Actions Secrets. أضف الأسرار التالية في إعدادات المستودع:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

لا ترفع ملف المفتاح أو كلمات المرور إلى المستودع. يجب استخدام المفتاح نفسه في كل تحديث لتثبيت النسخة فوق النسخة السابقة. احتفظ بنسخة احتياطية آمنة من ملف JKS.

## هوية التطبيق

الاسم الظاهر للمستخدم هو **نطيرو** فقط. احتُفظ بمعرّف الحزمة الداخلي `dz.tekhyat.n11` لمنع كسر التوافق مع عمليات التثبيت السابقة.
