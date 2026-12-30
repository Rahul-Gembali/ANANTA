# Ananta Arcade performance checks

During a drive, the meter at the bottom of the screen shows actual browser frame rate, mean frame time over at least 700 ms and payload in decimal MB. Timing pauses while in the garage or a menu. The down arrow uses the navigation entry's encoded body size, which can include HTTP compression. The file label uses the byte count embedded by the portable build when navigation size is unavailable. Cached visits can reuse the file. The game embeds its models, sounds, textures, fonts, styles and code in a single document. Development mode shows DEV.

## Traffic and road trip update

Compared with [a05f443](https://github.com/Rahul-Gembali/ananta-arcade/commit/a05f4437863d4dd3515e0ce12dc2d9a1fac884ce), the portable page grew from 5,931,805 to 5,961,147 bytes (+29,342 bytes, 0.49%). These sizes are before HTTP compression.

Run `python test/benchmark.py previous.html docs/index.html` for a paired comparison. The two-page mode alternates old and new frames, reversing the order on every pair. Each section warms up for two frames and measures 24 synchronized frames per version. This run used the Vayu GT, default traffic, Low quality and WebGL 2 in Chromium with SwiftShader at 480 × 300.

| Scene | Mean FPS before → after | Mean ms/frame | Median ms/frame | Mean draws | Approx. triangles/frame |
| --- | --- | --- | --- | --- | --- |
| City start | 1.96 → 2.39 | 509.16 → 419.01 | 379.50 → 348.65 | 234 → 224 | 293,021 → 196,604 |
| Konkan Coast | 2.72 → 3.78 | 367.32 → 264.81 | 334.70 → 242.85 | 237 → 152 | 553,039 → 274,582 |

Mean frame time fell 17.7% in the city and 27.9% on the coast in this paired run. Individual runs fluctuate substantially. An earlier sequential ten-frame test measured a city slowdown of 370.73 to 461.33 ms and a coast improvement of 418.59 to 344.47 ms. Use these figures for comparisons on this software renderer only. They do not establish performance on a phone or a hardware GPU.

The new renderer compacts visible instances on eligible single-view frames and retains off-camera contributors during shadow and reflection passes. It skips distant ground cover after its existing fade. Ocean updates depend on game time, camera motion and environment changes. Where idle callbacks are supported, the renderer prepares at most one additional highway tile before reaching the boundary.

## Earlier published game and release build

These are short software-renderer comparisons. Test the on-screen meter on the target device before choosing graphics settings.

| Scene | Previous FPS | Release FPS | Previous ms/frame | Release ms/frame | Previous draws | Release draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| City start | 2.26 | 3.38 | 441.69 | 295.79 | 244 | 207 |
| Konkan Coast | 2.29 | 7.30 | 436.13 | 136.99 | 204 | 241 |

The portable file changed from 5,914,648 to 5,496,172 bytes, a 7.08% reduction. Local startup through the first rendered garage frame averaged 5.00 s and 4.93 s respectively. Startup timing varies enough that this small difference is inconclusive.

The previous build is the published document at [a445c42](https://github.com/Rahul-Gembali/ananta-arcade/commit/a445c42f2bf47bcb3dc57cfb96a1c2923f1eaf1a). Both versions used the default Vayu GT, clear evening, Low, WebGL 2, Chromium with SwiftShader at 480 × 300 CSS pixels. The updated city and scenery mean this measures the overall release. The coast used more draws but processed fewer triangles. GPU throughput on a phone or laptop can differ substantially.

## Individual checkpoints

### 1. First instancing pass

An instrumented intermediate build was compared with the same scene after the first pass. This is separate from the previous public build. Each checkpoint used one short run.

| Scene | Before FPS | After FPS | Before ms/frame | After ms/frame | Before draws | After draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| City | 2.07 | 1.52 | 483.21 | 656.80 | 249 | 212 |
| Coast | 1.75 | 1.70 | 571.02 | 589.00 | 202 | 186 |

The file grew from 5,902,143 to 5,904,550 bytes. Startup changed from 4.590 s to 4.822 s. Instancing alone cut draw submissions and ran slower in this test. The later changes are included in the overall release results above.

### 2–5. Shadows, detail levels, atmosphere and culling

- Static sun maps refresh on a camera move beyond 3 m, rotation beyond about 2.6°, a significant change in light angle or FOV, a chunk change, rebasing or relevant setting changes. Moving cars use soft contact shadows that follow their transforms. A High WebGL 2 test recorded 355 sun-map draw calls on first render, zero on both stationary frames, 355 following a camera change and zero again while stationary. Changing to sunrise refreshed the maps once (295 draws).
- Trees use three crown and branch meshes. Traffic uses three models per car with distance hysteresis. City architecture retains major shapes and removes small relief in two stages. Exact ratios depend on the silhouette. Main buildings and permanent road markings stay visible. The player's vehicle keeps full detail.
- Mist and clouds are integrated at half width and height. Four depth-weighted samples reconstruct the atmosphere over the sharp image. The lightest render path skips velocity blur, shafts and heat distortion.
- The development test at 820 × 500 checked the city, Solo mode, seven highway positions and a return to the city. At city start with traffic, 195 of 381 mesh objects were instanced groups. All checked meshes had frustum culling on, finite bounds and indices. Ten inactive headlamp batches originally lacked instance bounds. They now have empty spheres while hidden, and active groups recompute their bounds after motion.

### 6–8. Vertex storage and materials

| Indexer input | Original corners | Unique vertices | Reduction |
| --- | ---: | ---: | ---: |
| Initial city garage | 120,063 | 52,730 | 56.08% |
| Cumulative through first city drive | 212,994 | 95,215 | 55.30% |

Counts cover geometry processed by the exact-match indexer, including rebuilt batches. Pre-indexed assets are excluded. All supplied attributes, including normals, colours and UVs, must match before merging. Hardware, façades, palms and traffic share repeated shapes and colours through instances. Terrain and individual road strips use indexed batches. Textures are cached across paint changes.

The generated road uses 80 m sections and a shared 1/512 m position grid. Static batches use normalized signed 16-bit positions, signed 8-bit normals and unsigned 8-bit colours. Asset positions and normals are quantized in the model files. Some buffers, including deformable player geometry, expand to floating point at runtime. Seam tests decode both sides at multiple origins, including ±1,234,560 m.

### 9. Meshopt and WebP

| Checkpoint | Portable bytes | Local startup |
| --- | ---: | ---: |
| New content before repacking | 6,986,372 | 4.782 s |
| Immediately after repacking | 5,493,224 | 4.945 s |

The 21.37% reduction includes WebP texture work. Meshopt and the outer gzip wrapper reduced the four binary packs together from 1,700,797 to 1,287,739 bytes. The encoder checks that decoded vertex and index streams match the input. Startup took 0.163 s longer in this pair. The final release includes subsequent code and attribution changes.

### 10. Regeneration

The route and seed select the terrain, road bends, tree geometry, placements and stops. No saved tree positions or terrain mesh are required. The two small plant models, photographs, car models and textures stay in the portable build. Audio noise is independent of the world seed.

## Reproducing the numbers

Use Node 24, Python Playwright and Chromium. Set BROWSER_PATH to select a Chromium executable. From the repository root, run the following.

```sh
npm ci
npm run build
git show a445c42:docs/index.html > /tmp/ananta-before.html
python test/benchmark.py /tmp/ananta-before.html
python test/benchmark.py docs/index.html
```

Each scene has two warm-up frames followed by ten timed frames with throttle held. The harness advances simulation by 16.667 ms per callback and synchronizes the WebGL context with a one-pixel readback. Timing uses the actual elapsed wall time around each frame. Draw counts are for the last timed frame. The release comparison averages the frame times over two runs per version and converts to FPS using 1,000 divided by the mean. The previous frame times were 412.07 and 471.31 ms in town, 427.34 and 444.91 ms on the coast. Release times were 268.87 and 322.70 ms in town, 134.62 and 139.35 ms on the coast. The previous startup times were 4.931 and 5.060 s. The release times were 5.176 and 4.676 s. One initial run that overlapped a separate touch test was excluded. Local startup includes navigation, initialization, settings selection and the first synchronized garage frame. Network speed is excluded.
