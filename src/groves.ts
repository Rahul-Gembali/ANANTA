import { T, V, place, shape } from "./mesh";
import { surface } from "./assets";
import { rand } from "./drive.ts";
// Two crossed cutouts retain a recognizable silhouette even at grazing angles.
export function groveKit() {
  const foliage = (asset: string) => {
    const m = new T.MeshLambertMaterial({
      map: surface(asset),
      side: T.DoubleSide,
      alphaTest: 0.34,
      vertexColors: true,
    });
    m.userData.keep = true;
    return m;
  };
  const leaves = foliage("island_tree_01"),
    shrubs = foliage("shrub_01"),
    pine = foliage("pine_sapling_small");
  function light(cam, atm, o) {
    const ambient = o.time > 6 && o.time < 18.8,
      transmit = o.transmission;
    const sun = V()
      .subVectors(atm.sun.position, atm.sun.target.position)
      .normalize();
    const forward = Math.max(0, cam.getWorldDirection(V()).dot(sun)) ** 3;
    // Thin leaf backlight approximation. Blend transmitted sunlight into both sides.
    const tint = ambient ? 0x516a32 : 0x324120;
    leaves.emissive.set(tint);
    pine.emissive.set(0x45666c);
    shrubs.emissive.set(tint);
    leaves.emissiveIntensity =
      pine.emissiveIntensity =
      shrubs.emissiveIntensity =
        transmit && ambient ? (0.1 + forward * 0.6) * atm.sun.intensity : 0;
  }
  function plant(group, trees) {
    for (let kind of [0, 1, 2]) {
      let pos = [],
        uv = [],
        col = [],
        ix = [];
      for (let [x, y, z, h, small] of trees) {
        if (+small !== kind) continue;
        let seed = rand(x * 23 - z * 6),
          w = h * (kind === 2 ? 0.58 : kind ? 5.5 : 0.94);
        for (let a of [seed * 1.2, seed * 1.2 + Math.PI / 2]) {
          const dx = (Math.sin(a) * w) / 2,
            dz = (Math.cos(a) * w) / 2,
            L = pos.length;
          pos.push(
            [x - dx, y, z - dz],
            [x + dx, y, z + dz],
            [x + dx, y + h, z + dz],
            [x - dx, y + h, z - dz],
          );
          uv.push(0, 0, 1, 0, 1, 1, 0, 1);
          ix.push(L, L + 1, L + 2, L, L + 2, L + 3);
          for (let j = 0; j < 4; j++) {
            const k = (0.83 + 0.4 * seed) * (j < 2 ? 0.71 : 1.12);
            if (kind === 2) col.push(k * 0.86, k * 1.06, k * 1.41);
            else col.push(k, k * 1.16, k * 0.88);
          }
        }
      }
      if (pos.length) {
        let g = shape(pos, ix, uv);
        g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
        let m = place(group, g, [leaves, shrubs, pine][kind]);
        m.receiveShadow = true;
        m.castShadow = kind !== 1;
      }
    }
  }
  return { light, plant };
}
