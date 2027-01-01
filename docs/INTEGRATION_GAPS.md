# TEKHYAT N11 — فجوات التكامل المعروفة

## Project source boundary
الأرشيف المرفق يحتوي حزمة مشروع التطبيق الكاملة المتاحة: Electron shell وخرائط ونماذج وصوت وخطوط وبيانات وأصول اللعبة. واجهة اللعبة الداخلية نفسها مخزنة كـproduction JavaScript bundle مضغوط داخل `game/assets/index-*.js`؛ لا توجد مجلدات مصدر غير مجمعة مثل `src/` أو ملفات TypeScript الأصلية. وحدات الميزات الجديدة محفوظة كملفات مستقلة في `game/features/` ومربوطة عبر bootstrap وpatch guarded.

ملفات المشروع والأصول الثنائية الكاملة لم تُرفع إلى GitHub بعد. السبب أن بيئة التنفيذ الحالية لا تملك مسار DNS إلى GitHub ولا أداة GitHub connector لنقل أرشيف المشروع الكبير كاملاً كـtree. يحتوي الفرع على سكربت PowerShell `scripts/push-complete-source.ps1` لرفع الملفات من نسخة مفكوكة على جهاز متصل بالإنترنت.

## 3D assets
تحريك الأبواب والنوافذ والسقف والمقعد والمساحات يعتمد على GLB nodes منفصلة ذات pivots صحيحة. أسماء موحدة مقترحة:
`door_FL`, `door_FR`, `door_RL`, `door_RR`, `glass_FL`, `glass_FR`, `glass_RL`, `glass_RR`, `sunroof`, `seat_driver`, `wiper_L`, `wiper_R`.
لا تحرّك body mesh بالكامل لمحاكاة باب غير منفصل.

## Map authoring
محرك القواعد مستقل، لكن الإشارات والمدارات ومعابر القطارات والرسوم والمواقف تحتاج مواقع route موثقة داخل الخريطة. تظل مصفوفات الأحداث فارغة إلى أن يضيف مصمم الخرائط route key والمسافة على الطريق s والإزاحة الجانبية x ويتحقق منها داخل اللعبة. لا يجوز وضعها عشوائياً.

## Hardware
Gamepad API يدعم قراءة محاور العجلة والدواسات والمعايرة والاهتزاز عند توفر actuator متوافق. Force Feedback الحقيقي يتطلب Native provider وIPC محدود الرسائل، force clamp، deadman timeout، وصفر قوة عند disconnect/focus loss.

## Build and test boundary
نجحت الاختبارات البرمجية 17/17، وفحوص التكامل 6/6، وفحص متطلبات الإصدار 13/13. أُعدّ مسار NSIS لتجميع Windows عبر Electron Builder. لم يُنتج ملف EXE في بيئة التنفيذ الحالية لأن `electron-builder` غير مثبت ولا يمكن الوصول إلى npm من البيئة غير المتصلة. أضاف الفرع GitHub Actions لبناء Windows بعد رفع الأصول الكاملة. لم يتم إجراء اختبار بصري يدوي داخل Electron أو معايرة عتاد فعلي؛ لا تعتبر الحزمة release-certified قبل ذلك.
