import { T, decal, rodGeo } from "./mesh";

const disk = new T.CircleGeometry(1, 32);
const dome = new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const drum = new T.CylinderGeometry(1, 1, 1, 20);
const finial = new T.CylinderGeometry(0.06, 0.42, 1, 10);
const cream = 0xffe4bb,
  ivory = 0xfff3d5,
  gold = 0xe2aa48,
  ochre = 0xca8052,
  plum = 0x502d29;

// Solid soffit, recessed extrados and two raised mouldings on both faces.
// The span stays open, including when viewed from beneath the arch.
function arch(
  b,
  x,
  z,
  r,
  spring,
  rise,
  depth,
  sideways = false,
  pointed = false,
) {
  const pt = (u, h, d) => (sideways ? [x + d, h, z + u] : [x + u, h, z + d]);
  const profile = (t) =>
    spring +
    rise * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** (pointed ? 1.24 : 2)));
  const n = 32;
  for (let i = 0; i < n; i++) {
    const a = -Math.cos((Math.PI * i) / n),
      c = -Math.cos((Math.PI * (i + 1)) / n);
    const A = profile(a),
      C = profile(c);
    b.lime.quad(
      pt(a * r, A, -depth),
      pt(c * r, C, -depth),
      pt(c * r, C, depth),
      pt(a * r, A, depth),
      pointed ? 0xbb9469 : 0x99644d,
    );
    for (const face of [-1, 1]) {
      const d = depth * face;
      b.lime.quad(
        pt(a * r, A, d),
        pt(c * r, C, d),
        pt(c * r, spring + rise + 1.22, d),
        pt(a * r, spring + rise + 1.22, d),
        pointed ? cream : 0xe0ad7b,
      );
      for (const [f, w, tint] of [
        [0, 0.32, ivory],
        [0.39, 0.13, pointed ? ochre : plum],
        [0.54, 0.17, ivory],
      ]) {
        const v = (u, h, e) =>
          pt(u * (r + e), h + e * (1 - u * u), d + face * (0.045 + f * 0.07));
        b.lime.quad(
          v(a, A, f),
          v(c, C, f),
          v(c, C, f + w),
          v(a, A, f + w),
          i % 2 && f === 0 ? cream : tint,
        );
      }
    }
  }
}
export function indiaGate(group, b, lit, z) {
  const sandstone = 0xe7b487;
  arch(b, 0, z, 10, 10, 9, 4.1);
  for (const side of [-1, 1]) {
    const x = side * 13.1;
    b.lime.box(x, 10, z, 6.2, 20, 8.25, sandstone);
    for (const [h, w, H, c] of [
      [0.9, 7.6, 1.8, 0x925239],
      [2, 7.3, 0.44, ochre],
      [2.5, 6.9, 0.62, cream],
      [9.82, 6.96, 0.54, cream],
      [10.24, 6.65, 0.18, ochre],
      [19.55, 6.63, 0.37, cream],
    ]) {
      b.lime.box(x, h, z, w, H, w + 2.26, c);
    }
    for (const f of [-1, 1]) {
      for (const u of [-2.37, 2.37])
        b.lime.box(x + u, 6.2, z + 4.2 * f, 0.43, 6.9, 0.45, cream);
      for (const h of [5, 7.6, 12.1, 14.8, 17.5]) {
        b.lime.box(x, h, z + f * 4.16, 3.87, 2.4, 0.14, 0xbe895f);
        b.lime.box(x, h, z + f * 4.28, 3.63, 2.17, 0.16, 0xe1b083);
        for (let j = -2; j <= 2; j++)
          b.box(
            x,
            h + j * 0.27,
            z + f * 4.37,
            2.62 - 0.44 * Math.abs(j),
            0.064,
            0.045,
            0x986344,
          );
      }
      for (const u of [-2.46, 2.46])
        lit.box(x + u, 3, z + 4.5 * f, 0.15, 0.47, 0.13, 0xffbe6b);
    }
  }
  for (const [h, w, H, d, c] of [
    [20.3, 33, 1, 9, ochre],
    [21, 34, 0.47, 9.5, cream],
    [23, 32, 3.6, 8.2, sandstone],
    [25, 34, 0.7, 9.5, cream],
    [25.6, 33, 0.58, 9.2, ochre],
    [26.4, 26, 1.2, 8.2, 0xdf9c69],
    [27.5, 20, 1, 7.7, 0xe9c098],
  ]) {
    b.lime.box(0, h, z, w, H, d, c);
  }
  for (let k = -15; k <= 15; k++)
    b.lime.box(k, 24.49, z, 0.53, 0.45, 8.9, cream);
  for (const f of [-1, 1]) {
    decal(
      group,
      "I N D I A",
      8,
      2.32,
      0,
      22.95,
      z + f * 4.14,
      "#e5b68c",
      "#633b2a",
      96,
    ).rotation.y = f === 1 ? 0 : Math.PI;
    for (const side of [-1, 1]) {
      const d = z + f * 4.25;
      for (const [rad, tint] of [
        [1.33, ochre],
        [1.1, cream],
        [0.88, 0xbc8159],
      ]) {
        b.lime.geo(
          disk,
          side * 11,
          22.9,
          d + f * (1.4 - rad) * 0.2,
          rad,
          rad,
          1,
          tint,
        );
      }
    }
  }
  b.lime.geo(drum, 0, 28.35, z, 3, 0.7, 3, 0xb87955);
  b.lime.geo(drum, 0, 28.85, z, 3.5, 0.38, 3.5, sandstone);
}

export function charminar(group, b, lit, x, z) {
  const lime = b.lime,
    m = 0xb17b43;
  lime.box(x, 0.24, z, 20, 0.48, 20, cream);
  for (const s of [-1, 1]) {
    arch(b, x, z + s * 7.25, 5.25, 6.4, 6.3, 0.91, false, true);
    arch(b, x + s * 7.25, z, 5.25, 6.4, 6.3, 0.91, true, true);
    for (const t of [-1, 1]) {
      const X = x + s * 7.18,
        Z = z + t * 7.18;
      lime.box(X, 6.7, Z, 3.9, 13.4, 3.9, cream);
      // Frame recessed lattice panels on both outward faces of each pier.
      for (const swap of [false, true]) {
        const face = (u, y, d, w, h, depth, c, target = lime) =>
          target.box(
            X + (swap ? d * s : u),
            y,
            Z + (swap ? u : d * t),
            swap ? depth : w,
            h,
            swap ? w : depth,
            c,
          );
        for (const y of [4.47, 10.84]) {
          face(0, y, 1.98, 2.89, 3.98, 0.1, m);
          face(0, y, 2.06, 2.58, 3.66, 0.11, ivory);
          face(0, y, 2.14, 2.09, 3.22, 0.1, 0x8e613e);
          face(0, y, 2.2, 1.88, 3.02, 0.05, 0x573f32);
          for (const u of [-0.72, -0.36, 0, 0.36, 0.72])
            face(u, y, 2.24, 0.08, 3.02, 0.07, cream);
          for (const j of [-1, 0, 1])
            face(0, y + j * 0.84, 2.28, 1.92, 0.086, 0.08, cream);
          face(0, y - 2.12, 2.12, 3.47, 0.24, 0.61, ivory);
          face(0, y + 2.04, 2.09, 3.47, 0.19, 0.52, cream);
          face(0, y + 2.27, 2.09, 2.75, 0.24, 0.45, m);
        }
      }
      lime.geo(drum, X, 14.7, Z, 1.94, 28.8, 1.94, cream);
      for (const h of [1, 7.3, 13.9, 18.6, 23.2, 28.4]) {
        lime.geo(drum, X, h - 0.31, Z, 2.18, 0.52, 2.18, m);
        lime.geo(drum, X, h + 0.05, Z, 2.51, 0.32, 2.51, ivory);
        lime.geo(drum, X, h + 0.49, Z, 2.29, 0.62, 2.29, 0xd8ae77);
        lime.geo(drum, X, h + 0.87, Z, 2.39, 0.18, 2.39, ivory);
        if (h < 13) continue;
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6,
            dx = Math.cos(a),
            dz = Math.sin(a);
          lime.box(
            X + dx * 2.25,
            h + 0.52,
            Z + dz * 2.25,
            0.18,
            0.64,
            0.15,
            ivory,
            a,
          );
          if (h < 28)
            lime.box(
              X + dx * 1.95,
              h + 2.27,
              Z + dz * 1.95,
              0.18,
              2.6,
              0.19,
              ivory,
              a,
            );
        }
      }
      lime.geo(dome, X, 29.34, Z, 2.05, 2.89, 2.05, ivory);
      b.brass.geo(finial, X, 32.89, Z, 0.93, 1.9, 0.93, gold);
      lit.geo(dome, X, 33.86, Z, 0.14, 0.2, 0.14, 0xffbe54);
    }
    for (let i = -4; i <= 4; i++) {
      const d = i * 1.19;
      for (const swap of [false, true]) {
        const panel = (u, h, off, w, H, D, color) =>
          lime.box(
            x + (swap ? off * s : u),
            h,
            z + (swap ? u : off * s),
            swap ? D : w,
            H,
            swap ? w : D,
            color,
          );
        panel(d, 16.23, 7.42, 0.22, 3.56, 1.1, cream);
        for (const a of [-1, 1])
          panel(d + a * 0.16, 17.56, 7.42, 0.33, 0.71, 1.12, ivory);
        panel(d, 19.68, 7.82, 0.48, 1.26, 0.5, cream);
        panel(d, 20.42, 7.82, 0.27, 0.37, 0.29, m);
        if (i % 2 === 0)
          lit.box(
            x + (swap ? s * 7.97 : d),
            15.59,
            z + (swap ? d : s * 7.97),
            0.16,
            0.33,
            0.16,
            0xffbe61,
          );
      }
    }
  }
  for (const [h, w, H, tint] of [
    [13.91, 16.63, 0.65, m],
    [14.39, 17.52, 0.41, ivory],
    [14.77, 16.45, 0.37, cream],
    [18.21, 16.6, 0.94, cream],
    [18.84, 17.4, 0.37, m],
    [19.08, 17.65, 0.24, ivory],
  ]) {
    lime.box(x, h, z, w, H, w, tint);
  }
  for (const s of [-1, 1])
    for (const swap of [false, true]) {
      const X = x + (swap ? 8.53 * s : 0),
        Z = z + (swap ? 0 : 8.53 * s);
      for (const [r, c] of [
        [1.31, m],
        [1.08, ivory],
      ]) {
        lime.geo(
          disk,
          X + (swap ? s * (1.4 - r) : 0),
          13.68,
          Z + (swap ? 0 : s * (1.4 - r)),
          r,
          r,
          1,
          c,
          swap ? Math.PI / 2 : 0,
        );
      }
      b.box(
        X + (swap ? s * 0.35 : 0),
        14.04,
        Z + (swap ? 0 : s * 0.35),
        0.09,
        0.81,
        0.09,
        plum,
      );
      b.box(
        X + (swap ? s * 0.35 : 0.27),
        13.68,
        Z + (swap ? 0.27 : s * 0.35),
        swap ? 0.09 : 0.61,
        0.09,
        swap ? 0.61 : 0.09,
        plum,
      );
    }
  decal(
    group,
    "CHARMINAR",
    6.6,
    1.04,
    x,
    18.17,
    z + 8.36,
    "#713f27",
    "#fff1c8",
  );
}

export function fort(group, b, lit, x, z) {
  const wall = b.stone,
    red = 0xf2835b;
  wall.box(x, 5, z, 16, 10, 38, red);
  for (let d = -18; d <= 18; d += 2) {
    wall.box(x, 10.48, z + d, 16.25, 1.1, 1.24, 0xffad77);
    wall.box(x + 8.2, 4.55, z + d, 0.5, 9.1, 0.35, 0xffb685);
  }
  wall.box(x + 8.1, 8.9, z, 0.62, 0.4, 38, 0xffcf96);
  for (const end of [-1, 1]) {
    const X = x + 6,
      Z = z + 16 * end;
    wall.geo(drum, X, 6.2, Z, 4, 12.4, 4, red);
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      const panel = (r, y, w, h, c, material = b.lime) =>
        material.box(
          X + r * Math.cos(a),
          y,
          Z + r * Math.sin(a),
          0.16,
          h,
          w,
          c,
          a,
        );
      panel(3.99, 9.17, 0.83, 1.9, 0xca7049);
      panel(4.08, 9.17, 0.56, 1.57, 0x542819);
      panel(4.15, 9.17, 0.095, 1.58, gold, b.brass);
      panel(4.02, 4.32, 0.21, 5.34, 0xcc7144);
    }
    for (const h of [1.25, 7.6, 10.5, 12.5])
      wall.geo(drum, X, h, Z, 4.38, 0.49, 4.38, 0xffbc88);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      wall.box(
        X + 3.97 * Math.cos(a),
        13.13,
        Z + 3.97 * Math.sin(a),
        0.59,
        1.16,
        0.89,
        0xff935e,
        a,
      );
    }
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        b.lime.geo(
          rodGeo,
          X + 1.42 * s,
          14.54,
          Z + t * 1.42,
          0.21,
          4,
          0.21,
          cream,
        );
    wall.box(X, 16.49, Z, 5.15, 0.61, 5.15, red);
    b.lime.geo(dome, X, 16.81, Z, 2.23, 2.22, 2.23, cream);
    b.brass.geo(finial, X, 19.66, Z, 0.82, 1.38, 0.82, gold);
  }
  wall.box(x + 8, 8, z, 6, 16, 16, 0xffa385);
  b.box(x + 11.06, 4.21, z, 0.22, 8.42, 7.88, 0x411e18);
  for (let k = -4; k <= 4; k++)
    b.box(x + 11.23, 4.15, z + k * 0.81, 0.18, 8.3, 0.71, 0x72321e);
  for (const h of [1.05, 3.8, 6.2]) {
    b.brass.box(x + 11.38, h, z, 0.12, 0.21, 7.66, 0xcd8549);
    for (let i = -4; i <= 4; i++)
      b.brass.box(x + 11.47, h, z + i * 0.82, 0.14, 0.16, 0.16, gold);
  }
  b.brass.box(x + 11.33, 3.6, z, 0.13, 7.2, 0.17, 0xcd8549);
  arch(b, x + 10, z, 4.04, 5, 4.6, 1.5, true, true);
  for (const sign of [-1, 1]) {
    wall.geo(drum, x + 10, 9, z + sign * 6, 1.62, 18, 1.62, red);
    for (const h of [2, 9.1, 13.8, 17.9])
      wall.geo(drum, x + 10, h, z + sign * 6, 1.9, 0.34, 1.9, 0xffb480);
    b.lime.geo(dome, x + 10, 18.2, z + sign * 6, 1.7, 2, 1.7, ivory);
  }
  for (let i = -3; i <= 3; i++) {
    const Z = z + i * 1.39;
    b.lime.geo(rodGeo, x + 11.34, 14.28, Z, 0.18, 3.82, 0.18, ivory);
    b.lime.geo(dome, x + 9, 16.52, Z, 0.77, 1.18, 0.77, ivory);
    lit.box(x + 11.55, 14, Z, 0.11, 0.46, 0.15, 0xffab47);
  }
  b.lime.box(x + 10, 16.23, z, 5, 0.51, 10.3, cream);
  b.brass.geo(rodGeo, x + 9, 20.19, z, 0.07, 7.2, 0.07, gold);
  for (const [i, c] of [0xff8832, 0xffffff, 0x108249].entries())
    b.box(x + 9, 23.3 - i * 0.65, z - 1.6, 0.064, 0.65, 3.2, c);
  b.geo(disk, x + 9.05, 22.65, z - 1.6, 0.29, 0.29, 1, 0x153880, Math.PI / 2);
  b.geo(disk, x + 8.95, 22.65, z - 1.6, 0.29, 0.29, 1, 0x153880, Math.PI / 2);
  decal(
    group,
    "लाल किला   •   RED FORT",
    8.5,
    1.34,
    x + 11.52,
    11.6,
    z,
    "#792a1e",
    "#ffe3ab",
    57,
  ).rotation.y = Math.PI / 2;
}

// Pink sandstone haveli on the west plaza. Recessed, shaded openings,
// turned columns and projecting jharokhas on both street-facing sides.
export function haveli(b, lit) {
  const x = 82,
    z = -16.5,
    rose = 0xc45842,
    clay = 0x9e3927;
  b.stone.box(x, 5.5, z, 10.1, 11, 8.1, rose);
  for (const [y, h, c, lip] of [
    [0.31, 0.45, ochre, 0.56],
    [0.65, 0.26, cream, 0.49],
    [10.98, 0.25, clay, 0.28],
    [11.38, 0.41, rose, 0.22],
    [11.66, 0.16, cream, 0.32],
  ]) {
    b.lime.box(x, y, z, 10.1 + lip * 2, h, 8.1 + lip * 2, c);
  }
  for (let level = 0; level < 3; level++) {
    const y = 0.86 + 3.36 * level;
    for (const front of [false, true]) {
      const count = front ? 4 : 3,
        offset = front ? 4.05 : 5.05;
      const point = (u, h, d) =>
        front ? [x + u, y + h, z + offset + d] : [x + offset + d, y + h, z + u];
      const block = (target, u, h, d, w, H, D, c) => {
        const [X, Y, Z] = point(u, h, d);
        target.box(X, Y, Z, front ? w : D, H, front ? D : w, c);
      };
      for (let col = 0; col < count; col++) {
        const u = (col - (count - 1) / 2) * 2.43;
        block(b.glass, u, 1.44, 0.043, 1.96, 2.76, 0.12, 0x32444d);
        block(b.lime, u, 0.054, 0.59, 2.4, 0.19, 1.43, cream);
        for (const side of [-1, 1]) {
          const q = u + side * 1.018,
            [X, Y, Z] = point(q, 1.18, 1.02);
          b.lime.geo(rodGeo, X, Y, Z, 0.134, 2.15, 0.134, cream);
          block(b.stone, q, 0.28, 1.02, 0.39, 0.38, 0.39, clay);
          block(b.lime, q, 2.16, 1.02, 0.46, 0.26, 0.43, cream);
          block(
            b.lime,
            u + side * 0.504,
            1.5,
            0.131,
            0.052,
            2.67,
            0.069,
            ochre,
          );
        }
        // Scalloped lintel in front of the glass, with a contrasting lower edge.
        const v = (j, rise) => {
          const k = j / 12;
          return point(
            u + 0.89 * Math.cos(Math.PI * k),
            2.13 + Math.sin(k * Math.PI) * 0.79 - (j % 2 ? 0 : 0.079) + rise,
            1.155,
          );
        };
        for (let j = 0; j < 12; j++) {
          b.lime.quad(
            v(j, 0),
            v(j + 1, 0),
            v(j + 1, 0.114),
            v(j, 0.114),
            cream,
          );
          b.lime.quad(
            v(j, 0.114),
            v(j + 1, 0.114),
            point(u + 0.89 * Math.cos((Math.PI * (j + 1)) / 12), 3.13, 1.155),
            point(u + 0.89 * Math.cos((Math.PI * j) / 12), 3.13, 1.155),
            rose,
          );
        }
        block(lit, u, 2.16, 0.56, 0.142, 0.31, 0.142, 0xffb550);
        if (level) {
          for (let n = -3; n <= 3; n++)
            block(b.lime, u + n * 0.24, 0.449, 1.08, 0.082, 0.61, 0.09, cream);
          block(b.lime, u, 0.79, 1.08, 2.32, 0.108, 0.198, cream);
        }
      }
      block(b.stone, 0, 3.1, 0.664, count * 2.43 + 0.58, 0.239, 1.46, clay);
      block(b.lime, 0, 3.258, 0.736, count * 2.43 + 1, 0.125, 1.68, cream);
    }
  }
  for (const sign of [-1, 1]) {
    const X = x + sign * 3.58;
    for (const i of [-1, 1])
      for (const k of [-1, 1])
        b.lime.geo(
          rodGeo,
          X + i * 0.855,
          12.54,
          z + k * 0.855 + 2.61,
          0.111,
          1.78,
          0.111,
          cream,
        );
    b.lime.box(X, 13.42, z + 2.61, 2.88, 0.26, 2.88, cream);
    b.stone.geo(dome, X, 13.5, z + 2.61, 1.21, 1.32, 1.21, rose);
    b.brass.geo(finial, X, 15, z + 2.61, 0.65, 0.86, 0.65, gold);
  }
}
