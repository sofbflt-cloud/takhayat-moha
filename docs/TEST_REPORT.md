# تقرير الاختبارات

## اختبارات الوحدات

الأمر:

```bash
npm test
```

يغطي حالياً 23 حالة:
- إعدادات التخزين والدمج والحدود الرقمية (3).
- إدخال لوحة المفاتيح واللمس، مفاتيح الأسهم، أزرار الانعطاف باللمس، محاور الدواسات، أزرار Gamepad edge-triggered، وإعادة تعيين المفاتيح وربط اختصارات اللعبة الأصلية عبر onAction (5).
- Ignition، Clutch/manual shift، Cruise، توقيع المطر، غياب مجسمات الأبواب والسقف (5).
- إشارة حمراء وغرامة، دفع toll، parking clock/charge، landmark persistence، roundabout yield (5).

## تحقق البنية

```bash
node scripts/patch-build.mjs
node scripts/verify-build.mjs
```

يتحقق من تحميل قاموس النصوص، صحة روابط المصادر، إزالة لوحة الإعدادات الإضافية، تفعيل الأسهم والمقود، MIME الخاص بـ`.mjs`، patch ABS مرة واحدة، ووجود جميع الوحدات والاختبارات. `patch-build.mjs` قابل لإعادة التشغيل دون تكرار.

## حدود الاختبار

لم يتم إجراء اختبار بصري ثلاثي الأبعاد على هاتف فعلي أو معايرة عجلة قيادة USB فعلية. يجب تنفيذ هذه الاختبارات قبل إصدار نسخة إنتاجية للمستخدمين.

## Additional release-build verification

- `npm run check:release`: PASS (13 required project paths found).
- `npm test`: PASS (17/17).
- `npm run verify`: PASS (6/6).
- `npm run build:win`: BLOCKED after preflight/patch/verify passed because `electron-builder` is not installed in this offline environment.
- `npm install --offline`: BLOCKED because Electron is not present in the local npm cache and the environment has no DNS/network access.
- Electron and electron-builder are pinned in package.json for a network-enabled Windows build runner. The GitHub Actions workflow runs the full preflight and installer build.

No Windows installer was generated in this environment.


## Android mobile validation
- `npm run mobile:verify`: 17/17 static integration checks passed.
- Checks cover the native Activity, manifest, landscape immersive mode, secure WebViewAssetLoader origin, disabled file access, WebAssembly/GLB MIME types, APK game-asset staging, path mapping regression guard, bridge injection, direct launch without activation and the editable text catalog, Gradle plugin and BuildConfig setup, dark theme, and Android workflow configuration.
- GitHub Actions Android configuration check passed on `main`; APK build steps were skipped because the binary game bundle, maps and 3D assets are not yet stored in GitHub.
- No APK has been compiled or tested on a physical device in this environment because Android SDK/Gradle tools are unavailable here.
