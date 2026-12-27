import { V, T, shape } from "./mesh";
import { random } from "./drive.ts";
// The three meshes are generated from identical branch axes and crown envelope.
// Coarser tiers use wider leaf clusters spanning the same outer crown.
export function treeMeshes(seed: number, pine: boolean, lod: number) {
  const rng = random(seed * 719 + 42),
    trunk = [],
    faces = [],
    leaves = [],
    ix = [],
    uv = [];
  function branch(
    a: T.Vector3,
    b: T.Vector3,
    width: number,
    end: number,
    sides: number,
  ) {
    const axis = b.clone().sub(a).normalize();
    const right = axis
        .clone()
        .cross(V(0, 0, 1))
        .normalize(),
      up = right.clone().cross(axis);
    const start = trunk.length;
    for (let k = 0; k < sides; k++) {
      const t = (k * Math.PI * 2) / sides;
      const n = right
        .clone()
        .multiplyScalar(Math.cos(t))
        .addScaledVector(up, Math.sin(t));
      trunk.push(
        a.clone().addScaledVector(n, width).toArray(),
        b.clone().addScaledVector(n, end).toArray(),
      );
      const u = start + 2 * k,
        v = start + 2 * ((k + 1) % sides);
      faces.push(u, v, u + 1, v, v + 1, u + 1);
    }
  }
  const shift = rng() * 0.07 - 0.035;
  branch(
    V(0, -0.024, 0),
    V(shift, pine ? 0.91 : 0.76, 0),
    pine ? 0.022 : 0.047,
    0.008,
    [9, 6, 4][lod],
  );
  for (let k = 0; k < [12, 4, 0][lod]; k++) {
    const h = k / 12,
      theta = k * 2.4;
    const w = pine ? 0.22 * (1 - h) : 0.29 - h * 0.13;
    branch(
      V(shift * 0.45, 0.24 + h * 0.37, 0),
      V(w * Math.cos(theta), 0.5 + h * 0.33, w * Math.sin(theta)),
      pine ? 0.013 : 0.027,
      0.005,
      [6, 3, 3][lod],
    );
  }
  const count = [76, 23, 6][lod],
    size = [0.132, 0.19, 0.267][lod];
  for (let k = 0; k < count; k++) {
    const a = k * 2.4 + 0.27 * rng(),
      v = (k + 0.5) / count;
    const h = pine
      ? 0.16 + size + v * (0.86 - 2 * size)
      : 0.26 + size + v * (0.74 - 2 * size);
    const spread = pine ? 0.31 * (1 - v) : 0.45 * Math.sqrt(4 * v * (1 - v));
    const w = Math.max(0, spread - size * 0.75) * (0.42 + rng() * 0.69);
    const center = V(w * Math.sin(a), h, w * Math.cos(a));
    const len = size * (pine ? 0.85 : 1),
      b = a + 0.78;
    const across = V(Math.cos(b), 0, Math.sin(b)).multiplyScalar(len);
    const rise = V(-Math.sin(b) * 0.19, 1, Math.cos(b) * 0.19).multiplyScalar(
      size,
    );
    const j = leaves.length;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      leaves.push(
        center
          .clone()
          .addScaledVector(across, x)
          .addScaledVector(rise, y)
          .toArray(),
      );
    ix.push(j, j + 1, j + 2, j, j + 2, j + 3);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
  }
  const pair = [shape(trunk, faces), shape(leaves, ix, uv)];
  for (const g of pair) {
    g.userData.keep = true;
    g.computeBoundingSphere();
  }
  return pair;
}
