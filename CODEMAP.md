# Code map

Search the exact symbol or marker in the indicated module. Start with the smallest relevant change. Avoid editing generated bundles.

| Change | Location | Entry point |
| --- | --- | --- |
| Paint options, stats, default preferences | src/drive.ts | cars, defaults |
| Curve, height, lanes, city limits | src/drive.ts | Road, biome |
| Brake and handbrake drifts, throttle and countersteering | src/drive.ts | @physics/drift |
| Rear tyre marks | src/skids.ts | skidMarks |
| Impact sparks and fragments | src/fragments.ts | fragments |
| Localized dents, panel deformation and repair | src/damage.ts | addDent, deform, panels |
| Acceleration, gears, damage and repair | src/drive.ts | drive, transmission, impact, clearImpact |
| Suspension, wheel loads, tyre slip, ABS and traction control | src/chassis.ts | suspensionState, sampleRoad, suspend, tyres, rotateWheels |
| Highway and ring steering, corner speed | src/assistance.ts | guidance, bendSpeed |
| Multi-car contacts and adaptive time steps | src/contacts.ts | contacts, subdivisions |
| Road-edge contact and street clearance | src/edges.ts, src/districts.ts | confine, clearance |
| Car panels, wheels, glass, lamps | src/car.ts | vehicle, @vehicle/body, @vehicle/greenhouse |
| Sports wheel openings and turn signals | src/arches.ts, src/fleetModels.ts | wells, lens, sportsCar |
| Steering wheel, live mirror and digital gauges | src/cabin.ts, src/instruments.ts | cockpit, seat, instruments |
| Coastal crossing placement and cables | src/sealink.ts | crossing, seaLink |
| City architecture, palm trees, highway, materials | src/world.ts | cityCell, palm, asphaltMat, create |
| Ring, feeders, ramps and recovery | src/districts.ts, src/perimeter.ts | cityRoad, cityExitAt, cityRecovery, feeder, perimeter |
| Heritage boulevard | src/monuments.ts, src/heritage.ts | haveli, charminar, fort, indiaGate, gate |
| Alpine terrain and precipitation | src/alpine.ts, src/drive.ts, src/showers.ts, src/botany.ts | alpine, peaks, snowStrength, showers, pine |
| Curved streets, waypoint selection and monuments | src/districts.ts, src/landmarks.ts | avenuePath, onAvenue, waypoint, plaza, temple, stop |
| Plant and rock clearance | src/planting.ts | plantRadius, setback, cityPlant |
| Shared draws, distance tiers and compressed attributes | src/instances.ts, src/packing.ts | Instances, indexCorners, compact |
| Frame timing and online payload | src/meter.ts, bundle.mjs | meter, game-bytes |
| Model encoding and decoding | tools/encode.mjs, src/codec.ts | MeshoptEncoder, decodeModels |
| Downloaded assets, compressed Vayu mesh | src/assets.ts | loadAssets, pbr, concept |
| Jaipur signs, gate, shops and auto-rickshaws | src/heritage.ts | market, haveli, gate, trafficAuto |
| Tree geometry, distance tiers and leaf light | src/groves.ts, src/trees.ts, src/botany.ts | groveKit, treeMeshes, botany, foliageMaterial |
| Airborne rain, wind and velocity streaks | src/showers.ts | showers |
| Puddles, ripple rings and wet reflections | src/rain.ts | wetRoad, hollows |
| Road parallax, metallic flakes | src/surfaceFX.ts | asphalt, finishPaint |
| Cascaded sun shadows | src/cascades.ts | sunCascades |
| Velocity blur, heat and sun shafts | src/lens.ts | lens |
| Tyre smoke | src/smoke.ts | tyreSmoke |
| Coastal mirror and caustics | src/ocean.ts | ocean, lightField |
| Fog and clouds | src/volume.ts | airPass, blend |
| Terrain stream and disposal | src/world.ts | stream, prefetch, reset |
| Fog, colour palette and lighting | src/sky.ts | palette, draw, follow |
| Shared geometry and textures | src/mesh.ts | sheet, place, canvas, clean |
| Junctions, passing and gap selection | src/pilot.ts | signalAt, decide, movePilot |
| Buses, trucks and motorcycles | src/transport.ts | transport |
| Per-instance visibility | src/visibility.ts | registerBatch, batchView |
| Custom itineraries and splits | src/trip.ts | Trip |
| Replay recorder and photo exports | src/replay.ts, src/studio.ts | Recorder, studio |
| Two-player connections and rendering | src/convoy.ts, src/together.ts | link, decodePose, together |
| Lane traffic and brake lights | src/traffic.ts | spawn, step, draw |
| Model dimensions and collision impulses | src/contact.ts | playerHulls, trafficHulls, resolve |
| Imported traffic meshes and lights | src/fleetModels.ts | loadFleet, lens, fleetCar, sportsCar |
| Paint and local reflections | src/paint.ts | paintProbe |
| Headlight pools and spray | src/effects.ts | effects |
| Drivetrain, tyres, weather, passing cars, impacts | src/sound.ts, src/acoustics.ts | sound, play, acousticZone, neighbours |
| Brand colour and layouts | src/style.css | --orange, #selection, footer |
| Loading artwork, progress and transition | index.html, src/launch/, src/style.css, src/main.ts, bundle.mjs | #load, stage, reveal |
| Icons and menu choices | src/icons.ts, src/ui.ts | icon, interfaceFor, show |
| Minimap, speed, dashboard and particles | src/instruments.ts | instruments, frame |
| Controller mapping | src/input.ts | pollPad |
| Keyboard, touch, camera, storage and loop | src/main.ts | act, setMode, frame |
| Challenge rules, daily seed, medals, personal bests | src/challenges.ts | course, Challenge.tick, recordKey |
| Challenge menu, objectives and results | src/challengeUI.ts, src/challenges.css | menu, brief, eventHUD, finishEvent |
| 3D gates and stop boxes | src/checkpoints.ts | checkpoints, marker |
| Offline build | bundle.mjs | dist/ananta-arcade.html |

## Implementation notes

Distances use metres. Simulation time uses seconds. Route progress s increases along negative Z. Vehicle orientation uses yaw in radians. The fixed update is 10 ms with up to eight substeps for nearby vehicles. The player and nearby traffic keep absolute coordinates. Drawing subtracts the nearest 500 m grid origin. Highway chunks are 80 m long. City blocks use a 112 m grid with curved cross streets. The 528 m radius ring streams in four quarters. Ramps switch scenes at 592 m. Seed-based placement regenerates previously visited geometry. Materials shared across chunks carry userData.keep. Dispose unshared resources when replacing the vehicle or switching routes.

## Editing with multiple tools

Commit a working tree before handing it to another editor. Pull the latest changes first. Keep concurrent edits in separate branches or worktrees. Run the tests and the production build after each change. For visual changes also open the standalone output, inspect the correct camera and repeat on a phone-sized viewport.
