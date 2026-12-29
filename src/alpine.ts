import { T } from "./mesh";
import {
  texture,
  uv,
  positionWorld,
  normalWorld,
  mix,
  vec2,
  vec3,
  normalMap,
} from "three/tsl";

// Terrain height is absolute. The floating origin only rebases horizontal axes.
// Sample the same rock grain for wind scour, colour, roughness and normals.
export function alpine(snow, rock) {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide });
  const coord = uv(),
    cliff = coord.mul(0.64);
  const rockMap = texture(rock.map, cliff);
  const grain = texture(rock.aoMap, cliff).r.mul(0.53).add(rockMap.r.mul(0.93));
  const up = normalWorld.y.abs();
  const height = positionWorld.y.add(grain.sub(0.55).mul(21));
  const cover = height
    .smoothstep(3, 68)
    .mul(0.67)
    .add(up.smoothstep(0.28, 0.99).mul(0.72))
    .add(grain.sub(0.58).mul(0.92))
    .smoothstep(0.37, 0.96);
  const ice = texture(snow.map, coord).rgb.mul(vec3(0.86, 0.96, 1.08));
  m.colorNode = mix(rockMap.rgb.mul(vec3(0.56, 0.63, 0.74)), ice, cover);
  m.roughnessNode = mix(
    texture(rock.roughnessMap, cliff).g,
    texture(snow.roughnessMap, coord).g,
    cover,
  );
  m.normalNode = normalMap(
    mix(texture(rock.normalMap, cliff), texture(snow.normalMap, coord), cover),
    vec2(1.06),
  );
  m.userData.alpine = m.userData.keep = true;
  return m;
}

// A seamless distant ridge behind the streamed terrain. Build the relief once,
// then tint it with the sky instead of regenerating it as the clock advances.
let skyline: HTMLCanvasElement;
export function peaks() {
  if (skyline) return skyline;
  const w = 3072,
    h = 230;
  skyline = document.createElement("canvas");
  skyline.width = w;
  skyline.height = h;
  const c = skyline.getContext("2d"),
    pixels = c.createImageData(w, h);
  const ridge = new Float32Array(w);
  const floor = new Int16Array(w);
  // Project successive folds of the range, drawing nearer slopes over the
  // distant ones. Split light across the crest and fade into valley haze.
  for (let layer = 0; layer < 87; layer++) {
    const d = layer / 86;
    for (let i = 0; i < w; i++) {
      const a = (2 * Math.PI * i) / w;
      const crest =
        7 * a + 0.7 + Math.sin(4 * a) * 0.41 + d * 0.78 * Math.cos(9 * a);
      ridge[i] = Math.min(
        h - 1,
        Math.max(
          0,
          114 +
            112 * d -
            (49 - 22 * d) * Math.abs(Math.cos(crest)) ** 4 +
            11 * Math.sin(11 * a + 3 * d) +
            7 * Math.cos(37 * a - 6 * d) +
            4 * Math.sin(96 * a + 17 * d) +
            1.7 * Math.cos(227 * a + 19 * d) +
            0.6 * Math.cos(702 * a - 14 * d),
        ),
      );
    }
    for (let i = 0; i < w; i++) {
      const y = Math.round(ridge[i]);
      const slope = (ridge[(i + 3) % w] - ridge[(i + w - 3) % w]) / 6;
      const face = Math.tanh(slope * 0.9);
      const snow = Math.max(
        0,
        Math.min(
          1,
          (155 - y + face * 14 + 6 * Math.cos(i * 0.19 + layer * 0.25)) / 45,
        ),
      );
      const tint =
        119 + snow * 69 + face * 32 + Math.sin(i * 31.13 + layer * 103.37) * 5;
      for (let row = layer === 0 ? y : Math.min(y, floor[i]); row <= y; row++) {
        const k = (row * w + i) * 4;
        pixels.data[k] = tint - 14;
        pixels.data[k + 1] = tint;
        pixels.data[k + 2] = tint + 17;
        pixels.data[k + 3] = Math.min(236, (h - row) * 2.8);
      }
      floor[i] = y;
    }
  }
  c.putImageData(pixels, 0, 0);
  return skyline;
}
