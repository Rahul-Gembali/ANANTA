import { T, place, rodGeo, decal } from "./mesh";
import { surface } from "./assets";
import { avenuePath } from "./districts.ts";

const cap = new T.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
const disc = new T.CircleGeometry(1, 32);
const bell = new T.CylinderGeometry(0.45, 1, 1, 12);
let wheel: T.MeshStandardMaterial;
// A stepped Odisha-inspired hall with carved chariot wheels. The photograph
// is a surface detail on the plinth, surrounded by raised stonework.
export function temple(
  group,
  b,
  x,
  y,
  z,
  side = 1,
  style = 0,
  featured = false,
) {
  const stone = b.stone,
    honey = style ? 0xedbb78 : 0xdba37d,
    red = style ? 0xb44522 : 0x9d543c;
  const box = (dx, h, d, w, H, D, c) =>
    stone.box(x + side * dx, y + h, z + d, w, H, D, c);
  for (let k = 0; k < 4; k++)
    box(0, 0.16 + k * 0.31, 0, 19 - k * 0.68, 0.33, 24 - k * 0.66, honey);
  box(0, 2.54, 0, 16, 2.72, 21, red);
  for (let h of [1.34, 3.81, 4.08]) box(0, h, 0, 17, 0.26, 21.8, honey);
  if (!wheel) {
    wheel = new T.MeshStandardMaterial({
      map: surface("chakra"),
      roughness: 0.94,
      side: T.DoubleSide,
    });
    wheel.userData.keep = disc.userData.keep = true;
  }
  const wheels = new T.InstancedMesh(disc, wheel, featured ? 8 : 6);
  const obj = new T.Object3D();
  for (let i = 0; i < 6; i++) {
    const dz = (i - 2.5) * 3.4;
    obj.position.set(x - side * 8.2, y + 2.55, z + dz);
    obj.rotation.y = (-side * Math.PI) / 2;
    obj.scale.setScalar(1.2);
    obj.updateMatrix();
    wheels.setMatrixAt(i, obj.matrix);
    box(-8.23, 2.55, dz, 0.42, 0.31, 0.31, 0xd4a473);
  }
  if (featured) {
    for (const sign of [-1, 1]) {
      obj.position.set(x + sign * 5.45, y + 2.56, z + 10.55);
      obj.rotation.y = 0;
      obj.updateMatrix();
      wheels.setMatrixAt(sign < 0 ? 6 : 7, obj.matrix);
      box(sign * 5.45, 2.56, 10.63, 0.28, 0.28, 0.45, 0xf5bf75);
    }
  }
  wheels.computeBoundingSphere();
  wheels.receiveShadow = true;
  group.add(wheels);
  for (const sx of [-6, 0, 6])
    for (let d = -9; d <= 9; d += 3) {
      box(sx, 6.6, d, 1.08, 5.15, 1.08, honey);
      for (let h of [4.46, 5.33, 8.5, 8.98])
        box(sx, h, d, 1.49, 0.28, 1.49, red);
    }
  box(0, 6.6, -3, 9, 5.08, 9, honey);
  for (let i = 0; i < 6; i++)
    box(
      0,
      9.35 + i * 0.55,
      0,
      16 - i * 1.65,
      0.59,
      22 - i * 1.36,
      i % 2 ? honey : red,
    );
  const rings = style ? 9 : featured ? 12 : 14;
  for (let j = 0; j < rings; j++) {
    const a = j / rings,
      w = style ? 11 - 8 * a : 10 - 6.7 * a * a;
    box(1, 12.8 + j * 0.91, -2, w, 0.93, w, red);
    box(1, 13.14 + j * 0.91, -2, w + 0.55, 0.17, w + 0.55, honey);
    for (const t of [-1, 0, 1]) {
      box(
        1 + t * w * 0.31,
        12.9 + j * 0.91,
        -2 + w * 0.5,
        w * 0.19,
        0.92,
        0.66,
        honey,
      );
      box(
        1 - w * 0.5,
        12.9 + j * 0.91,
        -2 + t * w * 0.31,
        0.65,
        0.92,
        w * 0.2,
        honey,
      );
    }
  }
  const top = 13 + rings * 0.91;
  b.geo(cap, x + side, y + top, z - 2, 2.48, 1.36, 2.48, honey);
  b.geo(bell, x + side, y + top + 1.63, z - 2, 0.55, 1.47, 0.55, 0xffad27);
  b.geo(rodGeo, x + side, y + top + 3, z - 2, 0.07, 4, 0.07, 0x945419);
  b.tri(
    [x + side, y + top + 4.9, z - 2],
    [x + side, y + top + 4.19, z + 1.7],
    [x + side, y + top + 3.7, z - 2],
    0xf95113,
  );
  for (let k = 0; k < 10; k++)
    box(0, 0.21 + k * 0.4, 14.7 - k * 0.48, 6, 0.43, 0.58, honey);
}
// A four-towered Deccan pavilion with open arches on all four sides.
function charbagh(b, lit, x, z) {
  const cream = 0xffe1ab,
    brass = 0xd48c36,
    mint = 0x55928e;
  b.stone.box(x, 0.36, z, 19, 0.72, 19, cream);
  for (const h of [11, 16]) {
    b.stone.box(x, h, z, 16, 1.4, 16, cream);
    b.box(x, h + 0.64, z, 16.9, 0.34, 16.9, brass);
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const X = x + side * 6.7,
        Z = z + end * 6.7;
      b.geo(rodGeo, X, 12.1, Z, 1.65, 24, 1.65, cream);
      for (const y of [1.3, 9.5, 11, 16.7, 20.2, 23.7]) {
        b.geo(rodGeo, X, y, Z, 2.1, 0.55, 2.1, brass);
        b.geo(rodGeo, X, y + 0.46, Z, 2.15, 0.38, 2.15, cream);
      }
      b.geo(cap, X, 24.2, Z, 2, 2.43, 2, mint);
      b.geo(bell, X, 27, Z, 0.24, 1.55, 0.24, brass);
      lit.box(X, 27.88, Z, 0.31, 0.31, 0.31, 0xffbe60);
    }
    for (let i = -7; i <= 7; i++) {
      const q = i * 0.71,
        depth = 0.55 + 3.6 * (1 - Math.sqrt(1 - (q / 5.1) ** 2));
      b.stone.box(
        x + q,
        10.4 - depth * 0.5,
        z + side * 6.8,
        0.72,
        depth,
        1.52,
        cream,
      );
      b.stone.box(
        x + side * 6.8,
        10.4 - depth * 0.5,
        z + q,
        1.52,
        depth,
        0.72,
        cream,
      );
      if (i % 2 === 0) {
        b.geo(rodGeo, x + q, 13.4, z + side * 6.9, 0.22, 3.9, 0.22, cream);
        b.geo(rodGeo, x + side * 6.9, 13.4, z + q, 0.22, 3.9, 0.22, cream);
      }
    }
  }
  b.geo(cap, x, 16.6, z, 5.25, 4.8, 5.25, mint);
  b.geo(bell, x, 21.8, z, 0.36, 1.4, 0.36, brass);
}
export function plaza(group, b, lit, kind, i, j) {
  const line = avenuePath(kind);
  for (let i = 1; i < line.length; i++) {
    const [x, s] = line[i - 1],
      [u, v] = line[i],
      a = Math.atan2(v - s, u - x),
      d = Math.hypot(u - x, v - s);
    if (i > 2 && i < 23)
      b.box(
        (x + u) / 2,
        0.033,
        -(s + v) / 2,
        d * 0.6,
        0.012,
        0.19,
        0xffc866,
        -a,
      );
    for (const k of [-1, 1]) {
      const mx = (x + u) / 2 - k * 8.9 * Math.sin(a),
        mz = -(s + v) / 2 - k * 8.9 * Math.cos(a);
      if (Math.max(Math.abs(mx - 56), Math.abs(mz + 56)) > 44) continue;
      b.box(
        mx,
        0.105,
        mz,
        d + 0.46,
        0.21,
        0.45,
        i % 2 ? 0xf3cf92 : 0x413735,
        -a,
      );
      if (i % 4 === 0) {
        b.geo(rodGeo, mx, 2.8, mz, 0.083, 5.6, 0.083, 0x343132);
        lit.box(mx, 5.7, mz, 0.52, 0.84, 0.52, 0xffd395);
        b.geo(cap, mx, 6.14, mz, 0.48, 0.37, 0.48, 0x522e22);
      }
    }
  }
  const near = kind > 0 ? -73 : -39,
    far = kind > 0 ? -39 : -73;
  if (Math.abs(kind) >= 4) {
    // Keep the full curve clear of steps and gardens, including at its apex.
    const x = 21,
      z = kind > 0 ? -82 : -30;
    if (kind === 4) stop(group, b, lit, 2, x, 0, z, 1);
    else if (kind === -5) stop(group, b, lit, 3, x, 0, z, 1);
    else charbagh(b, lit, x, z);
  } else if (kind < 0) charbagh(b, lit, 24, near);
  else if (i === 2 && j === 2) stop(group, b, lit, 3, 24, 0, near, 1);
  else if (kind === 3) {
    group.userData.sunTemple = true;
    // Keep the front steps, wheels and the long western façade clear of the gate.
    const x = 20.5,
      z = -54;
    temple(group, b, x, 0, z, 1, 0, true);
    for (let tier = 0; tier < 12; tier++) {
      const w = 10 - 6.7 * (tier / 12) ** 2;
      for (const k of [-1, 0, 1]) {
        const y = 12.92 + tier * 0.91;
        lit.box(
          x + 1 + k * w * 0.31,
          y,
          z - 2 + w * 0.5 + 0.34,
          0.095,
          0.41,
          0.045,
          0xffac3f,
        );
        lit.box(
          x + 1 - w * 0.5 - 0.34,
          y,
          z - 2 + k * w * 0.31,
          0.045,
          0.41,
          0.095,
          0xffac3f,
        );
      }
    }
    lit.geo(rodGeo, x + 1, 24.06, z - 2, 2.52, 0.14, 2.52, 0xffae47);
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const X = x + sign * 3.55,
          Z = z + 14.7 - i * 1.23;
        b.geo(rodGeo, X, 0.53 + i * 0.93, Z, 0.25, 1.03, 0.25, 0xb06937);
        lit.geo(cap, X, 1.06 + i * 0.93, Z, 0.27, 0.42, 0.27, 0xffad32);
      }
    }
    for (let d = -9; d <= 9; d += 3)
      lit.box(x - 6.56, 7.9, z + d, 0.1, 0.38, 0.38, 0xffc369);
    for (const [h, w, d] of [
      [4.19, 17, 21.8],
      [9.48, 16, 22],
      [11.65, 9.4, 16.56],
      [12.25, 7.75, 15.2],
    ]) {
      lit.box(x, h, z + d * 0.5 + 0.012, w, 0.065, 0.062, 0xffbd62);
      lit.box(x - w * 0.5 - 0.012, h, z, 0.062, 0.065, d, 0xffbd62);
    }
    for (let k = -3; k <= 3; k++) {
      b.stone.box(x + k * 1.9, 8.26, z + 9.5, 1.5, 0.72, 0.7, 0xf3c17c);
      lit.box(x + k * 1.9, 8.24, z + 9.87, 0.33, 0.27, 0.12, 0xffc069);
    }
    for (const sign of [-1, 1]) {
      b.stone.box(x + sign * 4.18, 6.42, z + 7.7, 0.78, 4.5, 0.86, 0xeaae66);
      lit.box(x + sign * 4.18, 6.47, z + 8.16, 0.16, 2.3, 0.1, 0xffac47);
    }
    b.stone.box(x, 0.08, z, 20, 0.16, 31, 0xd3986b);
    decal(
      group,
      "सूर्य मंदिर   •   SUN TEMPLE",
      10.8,
      1.25,
      x,
      9.45,
      z + 11.08,
      "#893a21",
      "#fff1b9",
      64,
    );
  } else temple(group, b, 24, 0, near, 1, Math.abs(kind) - 1);
  for (let k = 0; k < 4; k++) {
    const x = 82 + 8 * (k % 2),
      z =
        (Math.abs(kind) >= 4 ? (kind > 0 ? -23 : -83) : far) +
        8 * Math.floor(k / 2);
    const h = 10 + 4 * ((k + Math.abs(kind)) % 4);
    b.glass.box(x, h / 2, z, 7.5, h, 7.5, 0x44788e);
    for (let l = 2; l <= h; l += 4) b.box(x, l, z, 8, 0.36, 8, 0xf9d8a6);
  }
  for (const [x, z] of [
    [15, -55],
    [27, near + 14],
    [51, near - 16],
    [92, -54],
    [91, far - 12],
  ])
    if (
      Math.abs(kind) < 4 &&
      !(kind === 3 && x < 40) &&
      (kind > 0 ? Math.abs(x + z) : Math.abs(x - z - 112)) > 32
    )
      b.plants.push([x, -0.12, z, 7, 0]);
}
export function stop(group, b, lit, kind, x, y, z, side) {
  if (kind < 2) {
    temple(group, b, x, y, z, side, kind);
    return;
  }
  if (kind === 2) {
    // hillside water tower
    for (const a of [-3, 3])
      for (const d of [-3, 3])
        b.box(x + a, y + 5, z + d, 0.65, 10, 0.65, 0xe2b982);
    b.geo(bell, x, y + 11, z, 6, 4, 6, 0xd2ab79);
    b.geo(cap, x, y + 13, z, 4.2, 1, 4.2, 0x924533);
    return;
  }
  if (kind === 3) {
    // open market
    for (let i = -1; i <= 1; i++) {
      const X = x + Math.abs(i) * 1.6,
        Z = z + i * 6.3;
      for (let s of [-1, 1])
        b.box(X, y + 1.7, Z + s * 2.35, 0.16, 3.4, 0.16, 0x562d19);
      for (let k = -3; k <= 3; k++)
        b.box(
          X,
          y + 3.36,
          Z + k * 0.8,
          6,
          0.33,
          0.8,
          k % 2 ? 0xffedad : i ? 0xd55128 : 0x198578,
        );
      b.box(X, y + 0.7, Z, 3, 1.4, 5, 0xad6139);
      for (let k = 0; k < 5; k++)
        b.geo(
          cap,
          X - side,
          y + 1.4,
          Z - 2 + k,
          0.52,
          0.54,
          0.43,
          k % 2 ? 0xf29a1f : 0xa9c039,
        );
    }
    return;
  }
  const w = [0, 0, 0, 0, 12, 17, 9][kind],
    h = kind === 6 ? 8 : 4;
  b.stone.box(x, y + h * 0.5, z, 9, h, w, kind === 5 ? 0xfad88f : 0xffbe93);
  for (let k = 0; k < w - 2; k += 3)
    b.glass.box(
      x - side * 4.56,
      y + 2,
      z - w / 2 + 2 + k,
      0.18,
      2.43,
      2.29,
      0x274859,
    );
  b.box(
    x - side * 1.5,
    y + h,
    z,
    13,
    0.36,
    w + 2,
    [0x994627, 0x235756, 0x5a3530][kind - 4],
  );
  if (kind === 6) b.geo(cap, x, y + h, z, 4.4, 3, 4.4, 0xc97439);
  if (kind === 5)
    for (let j of [-6, 0, 6])
      b.box(x - side * 7, y + 2, z + j, 0.25, 4, 0.25, 0xf3dfbf);
  const label = decal(
    group,
    ["MALABAR COFFEE", "PUNJAB DHABA", "SAHARA LODGE"][kind - 4],
    w - 1,
    1.41,
    x - side * 4.81,
    y + h - 0.55,
    z,
    "#753721",
    "#ffdb92",
  );
  label.rotation.y = (-side * Math.PI) / 2;
}
