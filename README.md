# Ananta Arcade

**[Play Ananta Arcade on GitHub Pages](https://rahul-gembali.github.io/ananta-arcade/)**

A single-player browser driving game with an original Indian-inspired city, five road environments and a mixed Grand Tour. The vehicles, scenery, surface textures and engine sounds are generated locally. The game needs no sign-in, remote models, Blender installation or API key.

## Play

For offline play, download **docs/index.html** and open it in a recent desktop browser. If your phone's file viewer displays source or blocks scripts, use a web server and open the game in the browser. The static build in dist also works on hosting under a subdirectory. WebGPU requires a compatible browser, graphics adapter and secure context. The default path falls back to WebGL 2. Append `?webgl` to the URL to force WebGL 2.

Choose a car with the arrows, select paint and drag to inspect it. Choose Route or Conditions before starting. Open Settings from the garage or during a paused drive to tune traffic, steering, handling, graphics, audio and camera behaviour. Choosing a different route resets the vehicle's position. Returning to the garage starts a new trip. Your last settings and a separate saved drive preset use local browser storage when available.

Try Grand Tour at sunset with light traffic. The landscape changes roughly every 1.2 km. Press J to return to the city. Take the middle north–south boulevard to either end to leave the city again. The highway exit defaults to Konkan Coast if you started in the city.

| Action | Keyboard or mouse |
| --- | --- |
| Start / choose car | Enter / left and right arrows |
| Throttle / brake and reverse | W / S or up / down |
| Steering | A / D or left / right |
| Handbrake | Space |
| Select camera / hold rear view | C / B |
| Look / zoom | Drag / wheel |
| Indicators / hazards | Q, E / X |
| Lights / wipers / horn | L / V / H |
| Time and weather / mute | F / M |
| Recover / repair | R / T |
| City / garage | J / G |
| Instruments / pause | U / Esc or P |

**Touch** — Hold GAS or BRAKE, use the arrows or tilt on supported devices, drag the view and pinch to zoom. Hold BRAKE after stopping to reverse. Use the top buttons for routes, weather, views, recovery and pause. Landscape mode gives more room for controls.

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

This playable build uses original procedural geometry, a stylized environment and simplified vehicle dynamics. The garage performance figures are fictional vehicle specifications. A fixed-step motion model approximates tire slip, weight transfer, steering assistance and gears. Cosmetic damage deforms parts of the body and draws cracks. Traffic uses lane-following and timed crossings. It can overlap at busy junctions. The city is a fictional grid inspired by Jaipur. Roadside establishments are scenery.

The cockpit uses a dashboard overlay. Reflections use an environment map on hardware paths. Software WebGL reduces reflection quality. Weather transitions, sky and fog are approximations. The road streams in chunks on the main thread and a fast drive may reveal distant geometry loading. The game runs entirely in the browser without an account or multiplayer server. Multiplayer, motorcycles, full mechanical damage, fully modeled interiors and native-quality ray-traced rendering are outside this build.

## GitHub Pages

The published site uses the `docs` directory on `main`. Run `npm ci`, `npm test` and `npm run build` before committing changes. The build regenerates `docs/index.html` with scripts, styles and fonts embedded. Commit the updated file alongside the source. The `.nojekyll` file keeps the static output intact.
