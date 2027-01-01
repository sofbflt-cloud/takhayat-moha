# TEKHYAT N11 — فجوات التكامل المعروفة

## Source repository
المستودع كان فارغاً عند التدقيق الأولي، والأرشيف المرفق هو تطبيق Electron مبني مع bundle JavaScript مضغوط. الحزمة المنفذة تضيف وحدات مصدر جديدة فوق نسخة البناء؛ لا تدعي استرجاع السورس الأصلي المفقود.

## 3D assets
تحريك الأبواب والنوافذ والسقف والمقعد والمساحات يعتمد على GLB nodes منفصلة ذات pivots صحيحة. أسماء موحدة مقترحة:
`door_FL`, `door_FR`, `door_RL`, `door_RR`, `glass_FL`, `glass_FR`, `glass_RL`, `glass_RR`, `sunroof`, `seat_driver`, `wiper_L`, `wiper_R`.
لا تحرّك body mesh بالكامل لمحاكاة باب غير منفصل.

## Map authoring
محرك القواعد مستقل، لكن الإشارات والمدارات ومعابر القطارات والرسوم والمواقف لا تملك مواقع GIS موثوقة في بيانات الخريطة المفحوصة. لذلك تظل arrays فارغة حتى يضيف مصمم الخرائط route key والمسافة على الطريق s والإزاحة الجانبية x ويتحقق منها داخل اللعبة. لا يجوز وضعها عشوائياً.

## Hardware
Gamepad API يدعم قراءة محاور العجلة والدواسات والمعايرة والاهتزاز عند توفر actuator متوافق. Force Feedback الحقيقي يتطلب Native provider وIPC محدود الرسائل، force clamp، deadman timeout، وصفر قوة عند disconnect/focus loss.

## Test boundary
نجحت اختبارات الوحدات وفحوصات syntax وcompiled bundle patch على نسخة البناء. لم يتم إجراء اختبار مرئي يدوي داخل نافذة Electron أو معايرة عتاد فعلي في بيئة العمل؛ لا تعتبر الحزمة release-certified قبل ذلك.
