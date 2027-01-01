# TEKHYAT N11 — خوارزمية التنفيذ

## Bootstrap
```text
BOOT:
  wait for window.__tekhyat and await ready
  assert game.input.read and game.phys.step exist
  detect optional GLB nodes
  construct VehicleSystems, RoadSystems, Controls, HUDLayout
  snapshot original input/physics handlers
  install keyboard and gamepad adapters
  attach vehicle/road adapters
  watch physics identity after reset or vehicle change
  apply persisted HUD layout
  expose feature API
```

## Simulation frame
```text
FRAME(dt):
  raw = Controls.read()
  input = merge(raw, originalTouchInput)
  process action edges (ignition, cruise, wipers, washer, gear shift)

  telemetry = {
    speed, rpm, gear, drivenWheelSlip, brakeSlip,
    yawRate, expectedYawRate, lateralAcceleration, routeS, lateralX
  }

  vehicleState = VehicleSystems.update(dt, input, telemetry, environment)
  roadState = RoadSystems.tick(dt, telemetry)

  throttle = clamp(
    selectedThrottle * tcsScale * limiterScale * engineTorqueScale,
    0, 1
  )
  brake = clamp(rawBrake * absScale, 0, 1)
  steer = clamp(rawSteer + espCorrection, -1, 1)

  if roadState.blocked:
    throttle = 0
    brake = 1

  call original physics solver
  update supported visual/audio adapters outside critical solver path
  send haptic pulse only when supported and after cooldown
```

## Manual gearbox
```text
on gear-up/down rising edge:
  save pending direction
  if clutch < threshold:
    reject shift and warn
  else:
    clamp next gear to valid gear range
    update shift state and timer
```

## Road event algorithm
```text
ROAD_TICK(dt, routeS, lateralX):
  update local simulation clock

  for each traffic signal:
    compute phase from offset + cycle
    if red and within stop envelope: request stop
    if line crossed on red: issue one debounced fine

  for each roundabout:
    if entering and circulating traffic is detected: yield

  for each rail crossing:
    compute train schedule and barrier state
    if closed: hold vehicle before stop line

  for each toll booth:
    detect forward crossing once
    debit wallet; hold on insufficient balance

  for each parking zone:
    record entry time; on exit charge after grace or fine

  for each undiscovered landmark:
    if inside authored routeS/lateralX radius:
      persist ID and award once
```

All road features must use authored map coordinates and remain disabled when those coordinates are unreviewed.
