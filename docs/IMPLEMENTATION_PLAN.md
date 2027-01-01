# TEKHYAT N11 — خطة التنفيذ الهندسية

## ترتيب الأولوية والاعتماديات

| الأولوية | الميزات | الصعوبة | الاعتماديات |
|---|---|---|---|
| P0 | Runtime bridge، اختبار rollback، حالات الاختبار | متوسط | `window.__tekhyat` وواجهات input/physics |
| P1 | Ignition، Clutch، manual shift، stall، Cruise، limiter | متوسط–صعب | مدخلات الدواسات، RPM، القير، physics step |
| P1 | ABS toggle، TCS، ESP | صعب | solver ABS المضمّن وبيانات slip/yaw/ax/ay |
| P1 | Keyboard/gamepad remapping، Steering wheel axes | متوسط | Gamepad API والحفاظ على touch handlers |
| P1 | HUD customization | متوسط | عناصر HUD الحالية والتخزين المحلي |
| P2 | Wipers، washer، seat/mirror | متوسط | المطر، DOM overlay، عقد الموديل عند وجودها |
| P2 | Doors/windows/sunroof | صعب بصرياً | GLB nodes منفصلة ومحاور pivots صحيحة |
| P2 | Signals، roundabouts، rail crossings | صعب | بيانات route موثقة ومواقع s/x |
| P2 | Toll، paid parking، landmark discovery | متوسط | route authoring، wallet، map marks |
| P3 | Haptics | متوسط | actuator مدعوم في جهاز Gamepad |
| P3 | Force Feedback أصلي | عالٍ جداً | Native addon، Electron IPC، جهاز اختبار |
| P3 | مجسمات القطارات والحواجز والإشارات | عالٍ جداً | GLB assets وThree.js animation |

## مراحل التنفيذ

### A — Runtime integration
1. انتظر جاهزية `window.__tekhyat`.
2. افحص hooks المطلوبة قبل ربط أي adapter.
3. خزّن الدوال الأصلية وطبّق teardown يعيدها كما كانت.
4. أعد ربط physics adapter عند تبديل السيارة أو إعادة تشغيل المحاكاة.

### B — Vehicle dynamics
1. وحّد keyboard/gamepad/touch إلى input ranges محددة.
2. فعّل ignition state machine ومنع العزم عندما يكون المحرك متوقفاً.
3. فعّل clutch وmanual shift فقط للسيارات اليدوية.
4. طبّق stall rules، ثم cruise/limiter وTCS/ESP.
5. اجعل ABS الحالي قابلاً للتعطيل بدلاً من إضافة نظام ABS ثانٍ.

### C — Road rules
1. لا تفعّل أي عنصر طريق قبل مراجعة `routeKey`, `s`, `x` داخل اللعبة.
2. حدّث القواعد داخل simulation step وليس مؤقت DOM.
3. طبق phases للإشارات، الأولوية للمدارات، stop envelope للقطارات.
4. اربط رسوم الطريق والمواقف بالمحفظة الحالية مع منع الخصم المكرر.
5. احفظ landmark discovery مرة واحدة لكل معرف.

### D — Input and HUD
1. اجعل remapping يلتقط لوحة المفاتيح دون تعطيل touch.
2. نفّذ أزرار gamepad بحافة الضغط، وصفّر حالتها عند disconnect.
3. خزّن HUD coordinates كنسب من viewport لا كبكسلات ثابتة.
4. وفر reset وإخفاء وإظهار وحفظاً محلياً.

### E — Assets and hardware
1. وحّد أسماء GLB nodes للأبواب والنوافذ والمقعد والسقف والمساحات.
2. أضف pivots صحيحة لكل جزء متحرك.
3. أضف مجسمات الإشارات والقطار والحاجز والبوابة.
4. أضف Native FFB provider منفصلاً مع force clamp وdeadman timeout.

## بوابات القبول
- Unit tests لكل نظام، واختبارات integration للـRuntimeBridge.
- Patch البناء يجب أن يطابق fragment واحداً فقط وأن يكون idempotent.
- لا يتم تأليف مواقع إشارات/رسوم/معابر بالتخمين.
- لا يعلن اكتمال الأنيميشن دون عقدة GLB منفصلة.
- يجب اختبار gamepad والعجلة والسيارات اليدوية/الأوتوماتيكية على جهاز فعلي قبل إصدار نهائي.
