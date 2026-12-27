# Verification

Run `npm test` for deterministic generation, road bounds, vehicle dynamics, cosmetic damage, electronic speed limits, city exits and extended driving. The distance test advances the simulation without rendering. It measures logic and does not test memory or GPU throughput.

Run `npm run build` for a type check and portable build. To smoke-test a new version, open the portable HTML with the browser console visible.

1. Cycle cars and paint. Confirm the selected model changes. Start driving.
2. Accelerate, steer, brake, reverse and recover. Verify a collision affects body condition and T restores it.
3. Open the camera menu, cycle all views and test dragging on the canvas. Try cockpit view with midnight rain and wipers.
4. Press J. Drive through the city, turn at a crossing and return to the central boulevard to leave the city.
5. Try each route. Verify that setting traffic to zero removes the vehicles. Disable damage and shadows separately.
6. Save a custom drive in Settings. Make a change, load the preset and reload the page. Check that the saved preferences survived.
7. Repeat with the WebGL path and with a WebGPU-capable secure context. Confirm the selected backend in Settings. Inspect portrait and landscape controls.
8. Benchmark real hardware before assigning performance targets. Check memory over a long drive, especially after switching routes, opening the garage and replacing vehicles.

Cloud verification used Chromium with software adapters. The browser smoke test steps frames explicitly to test route and camera state on slow software rendering. Native phone sensors, physical gamepads, hardware performance and broad browser compatibility require separate testing.
