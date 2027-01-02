# Ananta Arcade

**[Play Ananta Arcade on GitHub Pages](https://rahul-gembali.github.io/ANANTA/)**

A browser driving game with an original Indian-inspired city, five road environments and a mixed Grand Tour. The game combines five playable cars, six textured traffic cars, buses, trucks, motorcycles and rickshaws, photographed materials, skies and foliage with procedural architecture, roads and synthesized engine audio. See [asset sources and licences](ASSETS.md). The game needs no sign-in, remote models, Blender installation or API key.

![Charminar and the Sun Temple frame the drive toward India Gate](screenshots/heritage-boulevard.jpg)

## Play

For offline play, download **docs/index.html** and open it in a recent desktop browser. If your phone's file viewer displays source or blocks scripts, use a web server and open the game in the browser. The static build in dist also works on hosting under a subdirectory. WebGPU requires a compatible browser, graphics adapter and secure context. The default path falls back to WebGL 2. Append `?webgl` to the URL to force WebGL 2.

Choose a car with the arrows, select paint and drag to inspect it. Choose Route or Conditions before starting. Open Settings from the top bar in the garage or while driving to tune traffic, steering, handling, graphics, audio and camera behaviour. Choosing a different route resets the vehicle's position. Returning to the garage starts a new trip. Your last settings and a separate saved drive preset use local browser storage when available.

Each session opens in **Ananta City**. Start straight ahead between Charminar on the left and the Konark-inspired Sun Temple on the right. Look left again for the Red Fort. Drive through India Gate, past the pink Jaipur market gateway and on toward the highway. These landmarks are original interpretations in a fictional city.

**Outer Ring Road** connects the city's 28 outbound streets in a 3.32 km loop. Follow the green signs or the minimap. North returns to your last highway, initially Konkan Coast. East goes to Western Ghats, south to Grand Tour and west to Konkan Coast. Turning onto the circle keeps you in the city. Driving beyond a signed ramp changes scenes with your car, damage and trip distance intact. Disable **Auto highway exits** to stay in the city. Press J or use Return to city in the pause menu to teleport back.

**Snow Pass** has patchy rock and snow on the lower slopes, frost on pine canopies, ploughed banks and deeper cover at altitude. Clear weather includes light windblown flurries in the alpine region. Turn off **Snow Pass flurries** in the weather panel to clear the air, or select **Snow** and adjust **Precipitation** and **Wind** for heavier snowfall. The automatic flakes are cosmetic. Explicit Snow weather also affects traction if weather grip is enabled.

![Windblown flakes and frosted pines on Snow Pass](screenshots/snow-pass.jpg)

Grand Tour streams 80 m road sections in both directions. The first landscape change comes after 960 m and the rest follow every 1.2 km. Every 6 km includes coast, mountains, forest, desert and snow. To reproduce a journey, use the same Highway seed in Choose route and select the same route. Roadside temples, stalls, water towers, cafés, dhabas and lodges are separated by at least 400 m. The city remains the default on reload.

**Solo drive** at the top of Settings hides traffic and parked rickshaws while retaining the selected density. The fullscreen button works in browsers that support it. The small performance meter shows FPS, milliseconds per frame and download size. The numbers pause in the garage and menus. See [performance measurements](PERFORMANCE.md).

| Action | Keyboard or mouse |
| --- | --- |
| Free drive / choose car | Enter / left and right arrows |
| Open Challenges in the garage | C |
| Throttle / brake and reverse | W / S or up / down |
| Steering | A / D or left / right |
| Start a drift from 30 km/h | Steer and tap S or down arrow |
| Handbrake / stationary burnout | Space / hold W and Space together |
| Select camera / hold rear view | C / B |
| Look / zoom | Drag / wheel |
| Indicators / hazards | Q, E / X |
| Lights / wipers / horn | L / V / H |
| Time and weather / mute | F / M |
| Recover / repair | R / T |
| City / garage | J / G |
| Instruments / pause | U / Esc or P |

**Touch** — Hold GAS or BRAKE, use the arrows or tilt on supported devices, drag the view and pinch to zoom. Hold BRAKE after stopping to reverse. Use the top buttons for routes, weather, views, recovery, settings, fullscreen and pause. Landscape mode gives more room for controls.

**Crash controls** — Open Settings → Driving. Turn off **Crash physics** to pass through moving traffic. The road boundaries still constrain your car without a crash rebound. When you switch collisions back on, overlapping vehicles must clear before they can hit you. With crashes on, disable **Vehicle damage** to keep impact forces but hide existing dents and prevent new damage. Select **Repair vehicle** in Pause or press T to permanently clear dents.

**Handling** — Each car has its own spring rates, damping and steering response. Watch the nose dip under braking, the rear settle on acceleration and the outside suspension compress in a turn. The game tracks grip at each wheel. Hard braking leaves less grip for steering, and a crest can briefly unload the tyres. With weather grip on, wet or snowy roads require a longer stop. The four combustion cars cut torque briefly during shifts. The Vajra E uses one forward ratio and stronger lift-off braking.

**Driver aids** — Open Settings → Driving. Manual steering is the default; holding GAS alone will not follow a bend. Two switches start on. **Anti-lock brakes · ABS** limits wheel lock under braking. **Traction control** reduces wheelspin under power. **Automatic steering (optional)** can follow the highway or outer ring only when deliberately enabled. **Automatic bend braking** adjusts speed to available grip while this assist is engaged; both start off. Steer to take over at any time. Watch for ABS, TC and BEND on the HUD. These aids cannot see traffic ahead.

**Traffic** — On highways, drivers check closing speeds on both sides before changing lanes. They signal before moving and leave more room in rain and snow. Switch off **Highway overtaking** to keep them in their lanes. In town the two directions share a green, amber and clearance cycle with the visible signals. On the map, teal dots show vehicles, red marks braking and amber indicates a lane change. Traffic reacts to your vehicle when Crash physics is enabled. Keep control at intersections. Drivers can still collide when cut off.

**Audio** — Each vehicle has a synthesized motor. The mix follows load, transmission shifts, turbo spool on the Tejas R and Arka X, and exhaust pops on the Vayu GT and Agni RS. Up to three neighbouring vehicles pan and shift in pitch as they pass. The road sound changes between regions. Try Western Ghats to hear the tunnel reflections. Use **Passing traffic**, **Ambience**, **Tires** and **Impacts and scrapes** to balance the mix.

**Bodywork** — Use Settings → Bodywork to pick a custom colour per car and select a gloss, satin, metallic or matte finish. A garage swatch restores the selected car's stock colour. Finish applies across the garage.

## Challenges

Choose **Challenges** in the garage, route menu or pause menu. All events and cars are available immediately. Keep your driving aids, weather and traffic settings or use Solo drive for a clear run. The clock starts when you move and pauses in menus, photo mode and replay. Press R to recover. Pause to restart or keep driving without a score.

| Event | Objective |
| --- | --- |
| India Rally | Follow nine gold lanes through Ananta City, Konkan Coast and Snow Pass. Each missed lane costs three seconds. Check your stage times at the finish. |
| Konkan Slalom | Place the centre of the car between the posts. Build a streak for up to 200 points per gate, with a speed bonus worth up to 300 more. |
| Thar Drift | In 60 seconds, link forward slides within two seconds to reach a 4× multiplier. Straighten up to bank your points before a crash. |
| Chai Express | Make three timed deliveries in the Western Ghats. Stop in each green box for half a second. Reverse if you overshoot. |
| Daily Dash | Race through eight gates on a course that changes at midnight in India. A miss adds five seconds. Retrying keeps the original course. |

Impacts and recoveries cost three seconds in timed events. They end a slalom streak or wipe unbanked drift points. Each result shows medal targets and a quick retry. The four permanent events have 12 tour medals to collect. A gold run earns all three medals for that event. Daily Dash is scored separately. Personal bests are local to the browser, shared across cars and settings for a given event and road seed. Daily records are separate for each date. Clearing browser data removes these records.

**Road trip** — Choose Route → Plan a road trip. Combine up to eight legs of 1, 2, 5, 10 or 20 km each. Your itinerary stays in this browser. Start from rest. The timer begins when the car rolls forward. Each registered impact or recovery adds three seconds. Your car, camera, damage and speed up to 94 km/h carry over to the next stage. Stages load separately. A different route or the garage ends the trip. Finish to see stage splits and a local personal best for the itinerary, car, seed and handling mode. This is a casual challenge. Conditions and assists can vary between runs.

**Photo and replay** — In Pause choose Photo mode (O) or Instant replay (Y). Drag to orbit, use the camera name to change view, and save a clean JPEG at the current rendering resolution. Replays keep up to 12 seconds of car and traffic poses in memory. Scrub or slow the clip to half or quarter speed. Resume returns to the live position. Particle effects, tyre tracks, other players and sound are outside the replay recording. Switching routes, recovering or changing traffic resets the buffer.

**Drive together** — Open Pause → Drive together on both devices. Use the same route and seed. On compatible Wi-Fi networks one player creates an invite and the other pastes it and chooses Join. Send the reply back to the host to connect. Only share codes with a trusted friend, since they contain network details. WebRTC uses a direct data channel without a lobby, relay or STUN server. Network isolation and browser settings can prevent pairing. If no network candidates are available the host may receive a two-window invitation instead. In the same browser profile, open a second game window and join with the TAB code. No reply is needed for this local mode. Keep both windows visible. Background or unfocused games can pause.

The other car appears within 285 m and is hidden at very close range. The two cars cannot collide. Each browser simulates its own weather and traffic. Solo drive hides the other vehicle. Use Disconnect or return to the garage to stop sharing your driving state.

**Drifting** — At 30 km/h or more, steer into a bend and tap BRAKE. Release BRAKE and apply GAS while steering to sustain the slide. Steer briefly in the opposite direction to straighten out. Use E-BRK for a sharper turn. The HUD shows your slip angle during a drift. You can disable **Brake + turn to drift** in Settings and keep using the handbrake.

**Standard gamepad** — Use left stick and triggers, X for the handbrake, A to start or cycle views, B to recover, Start to pause, and shoulder buttons for indicators. Standard mappings and device permissions vary.

## Build and test

Use Node 24 and npm. Run these commands from the project directory.

```sh
npm ci
npm test
npm run build
npm run dev
```

The development server binds to localhost. The production build type-checks the TypeScript project and uses Vite to bundle code and fonts. The bundling script also emits a portable HTML copy with the runtime licences. Keep matching versions of Three.js and its type definitions when upgrading. The source is the editing target. Rebuild after changes.

See CODEMAP.md for the feature index and TESTING.md for test coverage. Third-party runtime licences are included under licenses.

## Scope

The world and vehicle specifications are fictional. This arcade simulation updates at 100 Hz. When nearby vehicles move or spin quickly, it divides a tick into up to eight smaller steps. The solver checks oriented vehicle rectangles and uses the contact position, relative motion, mass and rotational inertia to calculate impact and friction forces. Eight points on your car check the road edges. A glancing hit can scrape the barrier while a harder offset collision can spin the car. Crowded pileups can still produce unusual motion.

Impacts dent the struck panel, including nearby lamps and trim. Only hard front impacts crack the windshield. A short delay between dents keeps a sustained contact from applying damage every tick. Collision forces remain active during this delay. Repair restores the original body shape.

All five player cars have independently animated wheels. Each tyre follows its own suspension travel and spin, and the front wheels turn through different angles in a corner. Traffic uses fixed wheels to keep rendering costs down. Traffic follows principal avenues and timed crossings. All 15 curved connections are open to the driver. Roadside establishments are scenery.

The cockpit and passenger views use a 3D steering wheel, dashboard and live rear-view mirror. The instrument graphics render at screen resolution. Turn off **Settings → Camera → Live rear-view mirror** to skip the extra camera pass. The mirror uses a 384 × 96 image and refreshes up to 20 times per second, or 10 on Low.

Look left at the first junction for a sandstone haveli with projecting balconies. On Konkan Coast with the default seed, drive 400 metres to the first cable-stayed bridge. Further crossings move with the world seed.

High and Ultra capture the surrounding streets in a 128-pixel cube map for the player car. The lighter driving modes use a prefiltered sky. Coastal water adds a reduced-resolution mirrored camera. Weather and sky simulation are approximate. The road streams in chunks on the main thread and a fast drive may reveal distant geometry loading. The game runs entirely in the browser without an account or multiplayer server. Direct two-player cruising is experimental. Motorcycles are traffic vehicles. Full mechanical damage, fully modeled interiors and ray tracing are outside this build.

## Rendering

Choose **Time & weather → Midnight rain** for a view of the temple lights, vehicles and shopfronts reflected in the road. Wind and vehicle speed change the angle and length of falling drops. Nearby objects obscure the rain behind them. In the cockpit, water beads collect between wiper passes. Rain and storms also produce expanding rings in puddles. **Road wetness** also lets you keep the puddles without active rain. To save rendering time, turn off **Wet road reflections** in Settings. This keeps the ripples and wet asphalt.

<img src="screenshots/sun-temple-rain.webp" width="300" alt="Illuminated Sun Temple and rain reflections from the first city junction in a portrait browser">


Use **Settings → Graphics → High** or **Ultra** for local paint reflections and sharper sun shadows. In **Conditions**, choose **Misty dawn** to try layered mist and headlight scattering. Adjust **Mist density** independently. Ultra caps resolution at 8.4 million pixels. Use Auto if frame rate drops.

![Misty dawn in Ananta City](screenshots/misty-dawn.webp)

| Technique | Implementation |
| --- | --- |
| Procedural noise | Seeded smooth curves, ridges and mist density |
| Normal mapping | Tangent-space surface detail on asphalt, rocks, grass and sandstone |
| Roughness maps | Green channel of packed maps with wet-weather adjustment |
| Ambient occlusion | Red channel of packed maps and local contact shading |
| Soft directional shadows | Filtered sun shadows when daylight and quality allow |
| Subsurface scattering approximation | View-dependent backlighting on thin foliage |
| Planar reflection | Mirrored camera with a rippled ocean grid |
| Water caustics approximation | Animated cellular light field on a shallow submerged shelf |
| Fresnel rim light | Angle-dependent specular response on clearcoat paint |
| Wet road reflections | A reduced-resolution camera mirrors the scene around the local road slope. Surface depressions and animated ripples vary the reflection. The approximation works best close to the car and on flatter roads. |
| Volumetric fog | Half-resolution mist with depth-aware reconstruction and distance haze |
| Volumetric clouds | Sunlit 3D density field with wind and a separate toggle |
| Metallic flakes | View-dependent glints anchored in the paint under the clearcoat |
| Local reflections | Periodic six-face world capture on High and Ultra, excluding the player |
| Parallax occlusion | Up to 12 height samples and a refined UV intersection on nearby roads |
| Cascaded shadows | Three filtered sun maps with blended splits at 23, 76 and 218 m |
| Tyre smoke | Ray integration inside expanding volumes with wind and directional light |
| Exhaust heat | Animated screen distortion anchored to the projected tail in clear weather |
| Sun shafts | Screen-space depth sampling towards the projected sun |
| Object motion blur | Camera and mesh velocities with a player exclusion mask |
| ACES filmic tone mapping | Three.js ACES output with a settings toggle |

![Late afternoon on the Monsoon Forest road](screenshots/monsoon-forest.webp)

For a quick test, choose Monsoon Forest in clear late-afternoon light. Hold throttle and handbrake together to spin up the engine and see smoke. In rain or storms the tyres kick up spray instead. Turn towards the sun to catch light through the trees.

Low and reduced Auto quality skip cascades, road parallax, sun shafts, motion blur and heat distortion. Low disables directional shadows. Touch Auto uses the lightweight atmosphere pass. Full atmospheric effects require WebGPU or WebGL 2 with floating-point colour targets. Screen-space effects can lose detail at the edge of the view. Parallax changes surface shading, leaving tyre contact and road geometry intact. Motion, fog and reflections can be adjusted in Settings and Conditions. The water and leaf effects approximate optical phenomena without simulating individual light paths.

## GitHub Pages

The published site uses the `docs` directory on `main`. Run `npm ci`, `npm test` and `npm run build` before committing changes. The build regenerates `docs/index.html` with scripts, styles and fonts embedded. Commit the updated file alongside the source. The `.nojekyll` file keeps the static output intact.

## Install and play offline

ANANTA is the independent development edition of Ananta Arcade; the competition
submission remains in its original repository. Open the new link above while
connected. In Settings, wait for **Offline play · Ready to play offline**, then
install the app through Chrome or use Add to Home screen. The service worker
stores the complete single-player build and icon assets on the device. Open the
installed app again without internet; multiplayer is not included in offline
play. Reconnect to receive updated builds. Browser storage clearing/eviction may
require loading the game online again. This edition's preferences and challenge
records use separate storage keys.

Under Settings → Driving → Steering control, choose **Buttons**, **Wheel**
(rotate the 360° lock-to-lock leather wheel by the rim or drag the hub horizontally, then release for speed-sensitive self-centering) or **Tilt** (calibrate using CENTER
TILT and grant motion permission where required). Tilt uses the current
orientation and leaves arrow controls available when the sensor is unavailable.
Automatic steering and bend braking are off on the first launch.
