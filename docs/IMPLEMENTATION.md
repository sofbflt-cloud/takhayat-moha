# TEKHYAT N11 — تقرير دمج الأنظمة المختارة

## نطاق المصدر الذي تم فحصه

الأرشيف المرفق يحتوي مشروع Electron القابل للتشغيل: `main.cjs`, `preload.cjs`, ملفات التفعيل والترخيص، صفحة اللعبة، خرائط JSON/BIN، النماذج ثلاثية الأبعاد، الصوت والخطوط. منطق الواجهة داخل `game/assets/index-*.js` هو bundle إنتاج مضغوط، ولا توجد مجلدات TypeScript/React أو ملفات `src` الأصلية في هذا الأرشيف. لذلك أُضيفت طبقة ES modules منفصلة فوق واجهات runtime المصدّرة بدلاً من الادعاء بإعادة إنشاء source maps مفقودة.

## الربط الفعلي

- `game/index.html` يحمل `features/boot.mjs` بعد ملف اللعبة المجمع.
- `boot.mjs` ينتظر `window.__tekhyat.ready` ثم يربط `game.input.read` و`game.step`.
- كل إدخال لوحة مفاتيح/لمس/Gamepad/عجلة قيادة يمر عبر Controls ثم VehicleSystems ثم RoadSystems قبل solver الأصلي.
- حُلّ ربط ABS داخل المعادلة الموجودة نفسها بواسطة `absEnabled`؛ لم تتم إضافة ABS ثانٍ.
- تم تسجيل MIME type لملفات `.mjs` في خادم `app://` المحلي داخل Electron.
- `scripts/patch-build.mjs` يعيد تطبيق التغييرات بأمان؛ يتوقف إذا تغيرت المعادلة المتوقعة أو ظهرت أكثر من نسخة.

## الميزات المربوطة

### السيارة
- حالات Ignition: RUNNING/OFF/STARTING/STALLED، ومنع عزم المحرك عند إيقافه.
- Clutch ومدخل يدوي للقابض، وتعطيل auto shift عندما يفعّل اللاعب النمط اليدوي، وطلب تبديل مع اشتراط ضغط القابض.
- Stall عند محاولة الانطلاق بغيار مرتفع دون القابض.
- ABS قابل للتفعيل والإيقاف عبر معادلة الفيزياء الموجودة.
- TCS يقلل throttle عند تجاوز slip threshold؛ ESP يصحح steering من yaw error.
- Cruise control مع تثبيت سرعة، وإلغاء عند الفرملة/القابض/ضغط دواسة التسارع أو انخفاض السرعة.
- Speed limiter.
- Wiper modes وwasher مربوطة بتوقيع `rain.update(dt, intensity, info)` الأصلي.
- Seat/camera and mirror adjustments محفوظة محلياً.
- Windows: النموذج الحالي يحتوي مجموعة `glass`؛ فتح الزجاج يخفي هذه المجموعة كلها كحل تقريبي، وليس تحريك كل نافذة على حدة.
- Doors/sunroof: يتم تفعيلها فقط عند وجود GLB nodes منفصلة باسم `door_FL`, `door_FR`, `door_RL`, `door_RR`, `sunroof` أو `roof_sun`.

### الطريق
- إشارات مرور بثلاث حالات، stopping envelope، وغرامة عند قطع الخط أثناء الأحمر.
- Roundabouts تمنح الأولوية للمركبات المتحركة القريبة ضمن conflict zone.
- Rail crossing يستخدم cycle وحالة الحاجز وstop envelope وغرامة.
- Toll booth يوقف السيارة ويطلب الدفع من محفظة اللعبة، ويحتفظ بحالة الدفع للرحلة الحالية.
- Paid parking يحتسب المدة والـgrace period ثم يخصم التكلفة عند الخروج.
- Landmark discovery يعطي مكافأة ويحفظ المعرّفات المكتشفة في localStorage.
- لا توجد مواقع افتراضية مخمّنة. أضيف event-authoring في لوحة الطريق لتسجيل موقع السيارة الحالي ثم تصدير/استيراد JSON.

### التحكم وHUD
- keyboard remapping وحفظ محلي للإعدادات.
- Gamepad device index, steering axis, deadzone, trigger buttons, optional analog pedal axes، button mapping actions، vibration عند توفر actuator.
- لا يتم وصف vibration بأنه Force Feedback. القوة المقاومة لعجلة القيادة تحتاج Native addon خاصاً بالجهاز، وهذا غير مضمن.
- HUD editor يحدد عناصر HUD المباشرة داخل `#ui` ويتيح تحريكها/إخفاءها/إعادة ضبطها.

## الاعتماديات والحدود الحالية

1. **مواقع الطريق:** يجب على مصمم المستوى/المطور وضع إشارات ومدارات ومعابر ورسوم ومواقف ومعالم عبر لوحة Road، ثم مراجعة مواقع `s/x` داخل اللعبة وتصدير `road-events.json`. لا تحتوي ملفات الخرائط الحالية تعريفات دلالية مؤكدة لهذه العناصر.
2. **الأصول ثلاثية الأبعاد:** الموديلات الموجودة لا تتضمن meshes مفصولة للأبواب والسقف الشمسي؛ يلزم تعديل GLB مع pivots صحيحة حتى تصبح الأنيميشن كاملة. إخفاء `glass` الحالي تقريب لفتح النوافذ.
3. **العجلة:** المحاور والدواسات قابلة للمعايرة من Gamepad API، لكن الاختبار يتطلب عجلة فعلية متصلة.
4. **Force Feedback:** يتطلب Native module وIPC آمن وحد قوة وdeadman timeout ووقف القوة عند فقد التركيز/فصل الجهاز.
5. **المرئيات:** نظام الطريق يطبق قواعد اللعب والتوقف والغرامات، لكنه لا ينشئ مجسمات إشارة/قطار/حاجز/بوابة جديدة. يلزم وضع props/GLB في الخريطة لتمثيلها بصرياً.
6. **اختبار التشغيل:** اجتازت الوحدات وفحوصات السكربت. لم يتم إجراء اختبار بصري داخل نافذة Electron في هذه البيئة أو معايرة عتاد Steering Wheel فعلي.

## طريقة الاختبار

```bash
npm test
node scripts/patch-build.mjs
node scripts/verify-build.mjs
```

`patch-build.mjs` متعمد أن يكون idempotent: إعادة تشغيله لا تضاعف patch. يفشل بأمان إذا لم يجد fragment ABS المتوقع بالضبط مرة واحدة.
