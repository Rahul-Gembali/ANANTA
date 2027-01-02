# Ananta Arcade asset credits

## Launch artwork

Both WebP images in `src/launch/` are in-game captures of the Vayu GT and Sun Temple at dusk. The vehicle, scenery and surface credits below also apply to these images.

## Vayu GT

The body in `src/assets/vayu.bin` adapts [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), © 2024 Darmstadt Graphics Group GmbH. Model and textures by Eric Chadwick. Licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). The source was based on [Unity Fan's public-domain Concept Car 004](https://sketchfab.com/3d-models/free-concept-car-004-public-domain-cc0-4cba124633eb494eadc3bb0c4660ad7e).

This adaptation removes the original texture set, emblems, wheels and some interior parts. It simplifies, rescales, quantizes and compresses the mesh, replaces the materials and adds game-specific wheels, lighting, a fictional plate and damage deformation. The name and specifications are fictional. The original creators do not endorse the game.

## Agni RS and Vajra E

The models in `src/assets/sports.bin` and maps in `sport0.webp` and `sport1.webp` adapt Mint’s [Supercar](https://mint.gg/free-3d-models/supercar) and [Electric Hypercar](https://mint.gg/free-3d-models/electric-hypercar), released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The meshes were oriented, simplified, quantized and compressed for the game. The two cars have fictional names and performance figures. Paint masks and lights are added at runtime. Their wheels are part of the body mesh.

## Sun temple wheels

The stone wheel map in `src/assets/chakra.webp` is cropped, resized and converted to WebP from [Konark Sun Temple Wheel](https://commons.wikimedia.org/wiki/File:Konark_Sun_Temple_Wheel.jpg) by Amartyabag, 2011. The photograph and this adapted map are licensed under [Creative Commons Attribution-ShareAlike 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). The stepped halls, relief, stairs and spires are original, procedurally built interpretations. No endorsement by the photographer is implied.

## Traffic cars

The six textured vehicles in `src/assets/traffic.bin` and `traffic0.webp` through `traffic5.webp` come from [Mint's CC0 vehicle collection](https://mint.gg/free-realistic-3d-car-models). Each body was reoriented, simplified, scaled and quantized, and the colour maps were re-encoded as WebP. Lights, shadows, contact dimensions and driving behaviour are added in-game. See [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

0. [1990s Family Sedan](https://mint.gg/free-3d-models/1990s-family-sedan)
1. [Black SUV](https://mint.gg/free-3d-models/black-suv)
2. [Blue Hatchback Car](https://mint.gg/free-3d-models/blue-hatchback-car)
3. [Realistic Modern Car](https://mint.gg/free-3d-models/realistic-modern-car)
4. [Red Sports Car](https://mint.gg/free-3d-models/red-sports-car)
5. [Silver Sedan Car](https://mint.gg/free-3d-models/silver-sedan-car)

## Poly Haven

These assets are released under [CC0](https://polyhaven.com/license). Maps are resized and encoded as WebP. Packed maps provide ambient occlusion and roughness. The asphalt includes the matching displacement scan. The compressed grove data contains simplified fern and shrub geometry. Tree trunks, branches, clusters and positions are regenerated from a seed. Leaf clusters use photographed textures at three levels of detail. Panoramas are converted from HDR and composited with procedural skies.

- [Asphalt 02](https://polyhaven.com/a/asphalt_02) and [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) by Rob Tuytel
- [Red Sandstone Wall](https://polyhaven.com/a/red_sandstone_wall) by Amal Kumar
- [Rock Face](https://polyhaven.com/a/rock_face) by Greg Zaal and Dario Barresi
- [Island Tree 01](https://polyhaven.com/a/island_tree_01) by Rob Tuytel and Rico Cilliers
- [Snow 02](https://polyhaven.com/a/snow_02) and [Sand 01](https://polyhaven.com/a/sand_01) by Rob Tuytel
- [Pine Sapling Small](https://polyhaven.com/a/pine_sapling_small) by Rob Tuytel and Rico Cilliers
- [Fern 02](https://polyhaven.com/a/fern_02) by Rob Tuytel and Rico Cilliers
- [Shrub 03](https://polyhaven.com/a/shrub_03) by Rico Cilliers
- [Shrub 01](https://polyhaven.com/a/shrub_01) by Rico Cilliers
- [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal and Jarod Guest
- [Belfast Sunset Pure Sky](https://polyhaven.com/a/belfast_sunset_puresky) by Dimitrios Savva, Greg Zaal and Jarod Guest

## Runtime and typography

Three.js, Meshoptimizer, fflate, Space Grotesk, Barlow Condensed and Noto Sans Devanagari licence texts are included in the licenses folder and in the portable build. The city layout, street art, auto-rickshaws, other two player vehicles and engine audio are generated in code.

## Mobile steering wheel

The original ANANTA virtual steering wheel is modeled and rendered from scratch by `tools/render-steering-wheel.py`. The transparent WebP is embedded in the game and requires no separate download or live 3D rendering.
