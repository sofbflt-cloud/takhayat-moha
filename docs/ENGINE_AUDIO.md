# Engine audio behaviour

The game already ships a layered engine-audio pipeline in its production runtime. This document records the integration contract for the extension layer.

## Dynamic engine response

- The audio worklet receives live engine RPM, throttle/load and overrun data every render frame.
- Petrol and diesel recordings are synchronized to combustion-cycle timing; a procedural engine model is used when a recording bank is unavailable.
- Each vehicle is tuned from its specification (cylinder count, diesel/turbo flags, output-to-mass ratio, exhaust and gearbox properties). This changes combustion character, tone, turbo whistle and overrun pops.
- Vehicle speed also drives wind, road and cabin noise; tyre slip drives scrub/skid layers; gear changes can trigger shift and exhaust transients.
- Camera position changes the cabin filtering so interior and exterior sound are not identical.

## Ignition state feedback

The feature extension now adds short procedural transients for:
- Starter motor cranking when the ignition changes to STARTING. Petrol and diesel use different crank pitch and filter settings.
- Engine firing when the start sequence completes.
- Engine shutdown when the ignition is switched off.
- A short sputter/cut-off when the manual-transmission stall condition is reached.

These effects use the existing sound manager and its audio bus. They do not add a second continuous engine loop, so the underlying RPM/load-driven audio remains the single source of engine revving.

## Safe fallback

All added effects are optional. If the sound manager or active AudioContext is unavailable, the driving and ignition systems continue without throwing. The sound manager is started lazily from the player's ignition interaction when needed.

## Validation

Run `npm test` to exercise the vehicle ignition transitions and verify the petrol/diesel starter-pitch distinction.
