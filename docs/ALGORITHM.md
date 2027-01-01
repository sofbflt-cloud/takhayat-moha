# خوارزمية تشغيل TEKHYAT N11 Extended Systems

## Bootstrap

```text
WAIT_UNTIL(window.__tekhyat.game && window.__tekhyat.ready)
AWAIT game.ready
LOAD persisted SettingsStore
LOAD RoadSystems(route = game.mapId)
CREATE Controls(game.input)
CREATE VehicleSystems(settings, controls)
CREATE HudEditor(settings, document.body)
CREATE FeatureUI(...)
SAVE original game.input.read and game.step
WRAP game.input.read and game.step
PUBLISH window.__tekhyat.extensions
```

## Physics frame

```text
STEP(dt):
  frameDt = clamp(dt)
  originalGameStep(dt):
    game.input.read():
      raw = Controls.read(keyboard, touch, selected gamepad, wheel axes)
      vehicleInput = VehicleSystems.processInput(raw, game, frameDt)
      finalInput = RoadSystems.update(game, vehicleInput, frameDt)
      return finalInput
    originalPhysics.step(finalInput, dt, routeCurvature, routeGrade)
  VehicleSystems.afterStep(game, frameDt)
```

## Vehicle state machine

```text
if ignition == RUNNING and keyI:
  ignition = OFF
else if ignition in [OFF, STALLED] and keyI:
  if manual and clutch < threshold: reject start
  else ignition = STARTING; timer = 0.95s

on each physics input:
  decrement start timer; when zero -> RUNNING
  if ignition != RUNNING: throttle=0; physics.pull=0
  if manual:
    clutch reduces effective pull
    if gear requested and clutch >= 0.68 and shift cooldown ended:
      gear = clamp(gear + request, 1, gearCount)
    else if wrong-gear launch persists > 0.48s:
      ignition = STALLED

  ABS is enabled/disabled in existing solver
  TCS reduces throttle from measured slip
  ESP limits steering correction using yaw error
  Cruise uses speed error with bounded integral; cancels on brake, clutch,
  manual accelerator override, or low speed
  Speed limiter reduces throttle above configured limit
```

## Road event tick

```text
ROAD_UPDATE(route, s, x, velocity, clock):
  for signal:
    phase = (clock + offset) mod cycle
    if near stop line and phase is red/yellow:
      shape brake/throttle
    if crossing line in red:
      issue debounced fine

  for roundabout:
    if inside approach and moving traffic overlaps conflict radius:
      yield to circulating traffic

  for rail crossing:
    compute barrier cycle
    if closed and inside warning envelope:
      force stop; fine if barrier line crossed

  for toll:
    if not paid for current run and inside approach:
      stop and expose payment action
    when paid from existing purse:
      release stop for this run

  for parking zone:
    start clock only while stopped inside zone
    on exit, charge elapsed minutes minus grace period

  for landmark:
    if within authored s/x radius and not previously discovered:
      persist discovery ID and award wallet reward once
```

## Road authoring rule

كل موقع يجب أن يحدد على المسار الفعلي بواسطة `s` (المسافة الطولية) و`x` (الإزاحة الجانبية) ثم يراجع داخل اللعبة. لا يتم إنشاء مواقع افتراضية على الخريطة بالتخمين.
