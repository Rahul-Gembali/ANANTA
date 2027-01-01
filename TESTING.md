# Verification

Run `npm test` for deterministic generation, road bounds, vehicle dynamics, cosmetic damage, electronic speed limits, city exits and extended driving. The distance test advances the simulation without rendering. It measures logic and does not test memory or GPU throughput.

Run `node --test test/detail.mjs` to check the four wheel openings on both sports chassis, interpolated texture coordinates, seeded bridge placement and clearance of the pillars, stays and anchors in both road directions. With world seed 23, drive from 370 m through 480 m on Konkan Coast and check the bridge from both sides. In cockpit and passenger views check the mirror orientation and toggle it in Camera settings. Return to Chase and check that only the exterior speed display remains.

Run `node --test test/chassis.mjs` to isolate suspension, grip, braking, corner assistance and collision tests. The five-minute Grand Tour test holds full throttle without steering or traffic in both handling modes. It requires zero impacts with optional steering and bend braking explicitly enabled. Check the distance covered as well as impacts when tuning corner speed. The collision tests include a six-car pileup, a tight junction, overlap when re-enabling crashes and seeded angled impacts that check the total kinetic energy of both cars.

Run `node --test test/highway-control.mjs` for default manual steering, migrated preferences, rail footprints and fade timing. Run `python test/route-transition.py` with the development server and Chromium to check camera, speed, damage, distance and held touch input across the city exit.

For a manual check, drive the same bend with **Automatic bend braking** on and off. With optional steering assist deliberately enabled and steering released, the BEND indicator should accompany automatic braking. Steer to take over. Check hard stops on clear, wet and snowy roads with weather grip on. Repeat a brake-and-turn drift above 30 km/h in clear weather and rain, then countersteer to recover. On a kerb or angled hit, watch for suspension movement on the struck side and check that repairing the car clears dents.

Run `npm run build` for a type check and portable build. To smoke-test a new version, open the portable HTML with the browser console visible.

1. Cycle cars and paint. Confirm the selected model changes. Start driving.
2. Accelerate, steer, brake, reverse and recover. Verify a collision affects body condition and T restores it.
3. Open the camera menu, cycle all views and test dragging on the canvas. Try cockpit view with midnight rain and wipers.
4. Press J. Verify Charminar and the Sun Temple flank the approach to India Gate, followed by the Jaipur gateway. Use a side street to join the ring, drive both directions, recover on a curve and try the four exits. North should remember the last highway. East, south and west should load Western Ghats, Grand Tour and Konkan Coast respectively. Confirm Auto highway exits can keep the car in the city.
5. Try each route. Turn on Solo drive. Verify that moving traffic and parked autos disappear. Turn Solo off and check the previous traffic density returns. Disable damage and shadows separately.
6. Save a custom drive in Settings. Make a change, load the preset and reload the page. Check that the saved preferences survived.
7. Repeat with the WebGL path and with a WebGPU-capable secure context. Confirm the selected backend in Settings. Inspect portrait and landscape controls.
8. Benchmark real hardware before assigning performance targets. Check memory over a long drive, especially after switching routes, opening the garage and replacing vehicles.

Cloud verification used Chromium with software adapters. The browser smoke test steps frames explicitly to test route and camera state on slow software rendering. Native phone sensors, physical gamepads, hardware performance and broad browser compatibility require separate testing.

## Traffic and visual regression checks

Run `npm test` to check equal-speed contacts, rear-end momentum transfer, oncoming collisions, crossing impacts, glancing blows and separating contacts. The solver uses metres, seconds, radians and kilograms.

For a manual check, select Ananta City with traffic on. Follow the hatchback in the left lane, then accelerate into it. It should gain speed, show brake lights and remain separated from the player. Repeat with damage turned off. The contact response should remain active. Check a low-speed scrape without steering into the adjacent car again.

Check the recessed shops from a side view. Compare paint reflections in High and Medium, then select Misty dawn and toggle volumetric fog. Some distance haze remains with volumetric fog off. Try the same steps on WebGL and WebGPU.

## Lighting, surfaces and movement

After building, run `python test/browser.py` with Python Playwright and Chromium installed. The WebGL 2 smoke test checks all graphics toggles, the garage, driving, controls and route transitions. Set `BROWSER_PATH` to use a particular Chromium executable.

For a visual pass, check these on High with clear weather in both rendering backends.

1. Drag the garage view across the bonnet. Toggle flakes and reflections individually, looking for fixed glints and a changing reflection of the street.
2. Hold Space and W for one second on dry pavement. On the Vayu GT both rear wheels should spin while the speedometer stays at zero. Release Space and watch the tyre smoke drift behind the car. Switch to rain and check for spray.
3. On Monsoon Forest, approach the sun late in the afternoon. Switch sun shafts and leaf translucency independently. Watch shadows near the car and at the next bend, then switch cascades off and back on.
4. Compare road cracks with parallax on and off from a low camera. Check exhaust distortion in chase view. At speed, the roadside should blur while the car and instruments stay sharp.
5. Switch camera, route and quality while moving. Look for a one-frame smear, stale scenery or smoke left behind after teleporting. Check the console for shader errors.


## Streaming and performance regression checks

Run `python test/mobile.py` after building to check the portrait layout, driver controls, stored preferences, full screen when supported and the live meter. This test emulates a 390 × 844 touch browser.

Run `npm run dev` and use another shell for `python test/stream.py`. Set `DEV_URL` if the server has a different address from `http://127.0.0.1:5173/`. This Playwright test uses the development-only inspection hook. It checks the city start, disappearing traffic, indexed geometry, frustum flags, finite bounding spheres and automatic resolution at sampled road positions from −148,882 m to 1,234,567 m. The jumps exercise streaming and coordinate rebasing. They do not simulate an uninterrupted journey over the full distance.

Run `python test/benchmark.py` following a production build for the short synchronized WebGL benchmark. An optional file path selects another portable build. See [measurement details](PERFORMANCE.md). Test repeatability with no other renders in progress. Separately, test a long drive on a physical device. The on-screen timing includes the browser's normal frame scheduling.

Use the top fullscreen button in a supported browser. Rotate to portrait and landscape, check the seven top controls and verify touch acceleration. Reload from a highway with an older three-car save and verify Ananta City is selected. Try both added sports cars, including the driver and passenger views.

## Crash controls and sound

Run `python test/audio.py` with the Vite development server running. Set GAME_URL if the local server uses a different port. The test uses Chromium's offline audio rendering to check five motor profiles, stereo direction, clipping, the crash switch and mute.

For a manual check, leave Solo drive off. Switch Crash physics off, drive through a car and switch it on while overlapping. The vehicles should separate by driving apart. Next, disable Vehicle damage and make contact. The impact should move the cars and leave no new dents. Enable damage, hit the rear corner, then repair it. Confirm that the plate and mount remain together and all damage clears.

## Snow Pass

Choose Snow Pass and Clear. Compare the lower rocky slopes and snowier upper slopes. Turn Snow Pass flurries off and on, then select Snow. Change wind and precipitation. Check that flakes drift during camera turns and pass behind the car. Rain should restore rain streaks. On Grand Tour with the default seed, compare the approach, centre and departure at 4.46, 5.00 and 5.86 km.

## Driving with traffic and friends

Run `node --test test/journey.mjs` for signal timing, following, lane changes, emergency braking, heavy-vehicle impacts, Doppler direction, tunnel boundaries, replay, route scoring and incoming vehicle validation.

With Vite running, set `GAME_URL` to the development origin and run `python test/tour.py` for a portrait drive, photo export, replay, route results and two-window cruising. The stage test moves the driver to each finish to avoid waiting for the entire trip. Run `python test/convoy.py` for the pairing protocol in two pages. Its output identifies whether WebRTC or the local browser transport ran. Check Wi-Fi separately on two physical devices with the same route and seed. Confirm the visible car follows the other device, the partner marker disappears on Solo and Disconnect works. Pairing needs no microphone or camera permission.

## Challenges

Run `node --experimental-strip-types --test test/challenges.mjs` for daily rollover, stage transitions, forward gate crossings, recovery, uninterrupted stops, drift banking, medals and a full-throttle rally simulation. With Vite running, use `python test/challenges.py` for a Chromium run covering all five events, pause, retry, local records, solo settings and returning to free drive. Set `GAME_URL` if the development server uses a different port. The browser test moves the car close to targets and steps the actual simulation through them. Set `CAPTURE_DIR` to an existing folder to save phone-sized screenshots.

For a manual run, tap Challenges on a phone in portrait and landscape. Race India Rally with traffic, check the gold arrows against the sun and miss a lane on purpose. Check the three-second penalty and try a second run with Solo drive. Overshoot a stop in Chai Express, reverse and hold still until the delivery registers. In Thar Drift compare a short slide followed by two seconds upright to a slide that ends in a crash.
