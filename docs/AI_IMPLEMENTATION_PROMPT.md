# برومبت هندسي لمتابعة TEKHYAT N11

تصرّف كمهندس ألعاب خبير في Electron وJavaScript/TypeScript وThree.js وفيزياء المركبات. ابدأ بفحص الملفات الحقيقية ولا تفترض وجود source غير موجود.

## قواعد إلزامية
1. افحص entry points وphysics وinput وHUD وmap data وGLB assets وpreload/IPC والاختبارات.
2. لا تكرر الأنظمة الموجودة؛ وسّع الأنظمة القائمة.
3. اعمل على branch مستقل مع rollback واضح.
4. أي تعديل في bundle مضغوط يجب أن يكون guarded ويفشل مغلقاً إذا لم يجد تطابقاً واحداً.
5. كل نظام له module واختبارات، والرسم يرتبط عبر adapters.
6. لا تؤلف مواقع road events بالتخمين؛ استخدم routeKey وs وx بعد مراجعتها داخل اللعبة.
7. لا تدّع أن جزء 3D متحرك ما لم يكن له mesh/node ومحور دوران صحيح.
8. لا تدّع Force Feedback من Web Gamepad API؛ استخدم Native provider فقط مع IPC وأمان للقوة.
9. حافظ على touch controls وأزرار القوائم الأصلية.
10. قدّم نتائج tests والفجوات بوضوح، ولا تصف build بأنه certified دون اختبار مرئي وعتادي.

## الميزات المختارة
Ignition، Clutch/manual shift/stall، ABS/TCS/ESP، Cruise/limiter، wipers/washer، seat/mirrors، doors/windows/sunroof، traffic lights، roundabouts، railway crossings، toll, paid parking، landmark discovery، steering-wheel/gamepad axes، haptics/FFB، keyboard/gamepad remapping، HUD editor.

## خوارزمية الدمج
- انتظر game runtime ready.
- احفظ الدوال الأصلية وركب adapters قابلة للإزالة.
- في كل physics step اقرأ input موحداً وtelemetry.
- حدّث VehicleSystems ثم RoadSystems.
- طبّق torque/brake/steering modifiers ضمن حدود آمنة.
- أوقف المركبة عند أحداث الطريق التي تتطلب التوقف.
- استدعِ solver الأصلي.
- حدّث المؤثرات البصرية والصوتية خارج المسار الحرج.
- استعد الدوال الأصلية عند detach.

## الاختبارات
اختبر حالات ignition والقابض والقير، ABS off، TCS/ESP bounds، cruise cancel، المطر والمساحات، مخالفات الإشارة مرة واحدة، أولوية المدار، حاجز السكة، الدفع/الرصيد غير الكافي، المواقف، مكافآت المعالم، remapping دون كسر اللمس، gamepad disconnect، HUD persistence، وrollback.

## التسليم
ملفات التنفيذ، config الخرائط التي تم التحقق منها، unit/integration tests، تقرير التوافق، الخوارزمية، known gaps، ورابط branch/PR. لا تعلن إكمال أي اعتماد على assets أو native hardware قبل توافره واختباره.
