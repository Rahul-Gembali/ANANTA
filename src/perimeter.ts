import { decal, place, rodGeo, shape } from "./mesh";
import {
  edge,
  exitRadius,
  feeder,
  junction,
  ringRadius as R,
  streets,
} from "./districts.ts";
import { random } from "./drive.ts";
type Point = [number, number, number];

// One quarter of the belt and its seven feeders, modelled looking north.
// Asphalt uses metre-scale UVs even where the connecting roads bend.
export function perimeter(
  group,
  b,
  paint,
  lit,
  asphalt,
  side: number,
  seed: number,
) {
  group.rotation.y = (-side * Math.PI) / 2;
  const points: Point[] = [],
    uv: number[] = [],
    indices: number[] = [];
  function strip(
    f: (d: number, t: number) => Point,
    width: number,
    marks: boolean,
    dash: boolean,
  ) {
    const k = points.length;
    for (const q of [f(-width, 0), f(width, 0), f(width, 1), f(-width, 1)]) {
      points.push(q);
      uv.push(q[0] / 8, -q[2] / 8);
    }
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    if (!marks) return;
    for (const lane of [-2, -1, 0, 1, 2]) {
      if (Math.abs(lane) === 1 && !dash) continue;
      const u = lane * (width - 1) * 0.5;
      const mark = (a, t): Point => {
        const [x, y, z] = f(a, t);
        return [x, y + 0.024, z];
      };
      const end = Math.abs(lane) === 1 ? 0.84 : 1;
      paint.quad(
        mark(u - 0.09, 0),
        mark(u + 0.09, 0),
        mark(u + 0.09, end),
        mark(u - 0.09, end),
        lane === 0 ? 0xffc158 : 0xefe8dc,
      );
    }
  }
  const step = Math.PI / 256;
  for (let k = -64; k < 64; k++) {
    const a = (k + 0.5) * step,
      x = R * Math.sin(a),
      v = R * Math.cos(a);
    const crossing = streets.some(
      (u) => Math.abs(x - u) < 18 || Math.abs(v - Math.abs(u)) < 15,
    );
    strip(
      (d, t) => [
        (R + d) * Math.sin((k + t) * step),
        0.018,
        -(R + d) * Math.cos((k + t) * step),
      ],
      11,
      !crossing,
      k % 2 === 0,
    );
    if (!crossing && k % 2 === 0) {
      for (const d of [-1, 1]) {
        const U = (R + d * 11.35) * Math.sin(a),
          V = -(R + d * 11.35) * Math.cos(a);
        b.box(U, 0.41, V, 0.16, 0.82, 0.16, 0x273042);
        lit.box(U, 0.71, V, 0.186, 0.125, 0.186, 0xffb241);
      }
    }
    if (k % 5 === 0 && Math.abs(x) > 20) {
      const X = (R + 13) * Math.sin(a),
        Z = -(R + 13) * Math.cos(a);
      b.geo(rodGeo, X, 4.4, Z, 0.105, 8.8, 0.105, 0x35434e);
      b.box(X, 8.8, Z, 2.3, 0.18, 0.5, 0x38404d, -a);
      lit.box(X, 8.69, Z, 2.1, 0.08, 0.42, 0xffdea6, -a);
    }
  }
  // Close the last half of the outer streets on the two positive grid edges.
  if (side <= 1)
    for (let i = -346; i < 346; i += 4) {
      strip(
        (d, t) => [i + 4 * t, side ? 0.008 : 0.005, -edge + d],
        10,
        Math.abs(i + 2 - Math.round((i + 2) / 112) * 112) > 11,
        i % 8 === 2,
      );
    }
  for (const u of streets) {
    const end = junction(u),
      limit = u ? end : exitRadius + 115;
    const n = Math.ceil((limit - edge - 10) / 5);
    for (let k = 0; k < n; k++) {
      const v = edge + 10 + ((k + 0.5) * (limit - edge - 10)) / n;
      strip(
        (d, t) => {
          const s = edge + 10 + ((k + t) * (limit - edge - 10)) / n;
          return [feeder(u, s, side) + d, 0.001, -s];
        },
        10,
        Math.abs(v - end) > 19,
        k % 2 === 0,
      );
    }
    if (u) {
      const z = end - 30,
        x = feeder(u, z, side);
      for (const a of [-1, 1])
        b.box(x + a * 11.9, 3.5, -z, 0.16, 7, 0.16, 0x424d54);
      b.box(x, 7.1, -z, 24.2, 0.35, 0.28, 0x465661);
      b.box(x, 7.7, -z, 11.4, 2.3, 0.22, 0x204335);
      decal(
        group,
        "←    RING ROAD    →",
        11.2,
        2.15,
        x,
        7.7,
        -z + 0.13,
        "#115342",
        "#f8f3e7",
        56,
      );
    }
  }
  for (const v of [R - 42, R + 28]) {
    for (const a of [-1, 1])
      b.box(a * 11.3, 3.6, -v, 0.24, 7.2, 0.24, 0x62747d);
    b.box(0, 7.14, -v, 23, 0.48, 0.32, 0x44545b);
    b.box(0, 7.8, -v, 16, 2.36, 0.23, 0x22443e);
    const label = ["HIGHWAY", "WESTERN GHATS", "GRAND TOUR", "KONKAN COAST"][
      side
    ];
    decal(
      group,
      v < R
        ? "←   RING    •    " + label + "   ↑   •    RING   →"
        : label + "    ↑",
      15.8,
      2.22,
      0,
      7.8,
      -v + 0.18,
      "#13604e",
      "#fffbe8",
      68,
    );
  }
  for (const a of [-1, 1]) {
    const theta = a * 0.106;
    const x = R * Math.sin(theta),
      z = -R * Math.cos(theta);
    for (const d of [-13, 13])
      b.box(
        x + d * Math.sin(theta),
        3.55,
        z - d * Math.cos(theta),
        0.22,
        7.1,
        0.22,
        0x465661,
      );
    b.box(x, 7.2, z, 0.35, 0.42, 26.2, 0x465661, -theta);
    const angle = (a * Math.PI) / 2 - theta;
    b.box(x, 7.85, z, 13.3, 2.44, 0.22, 0x16483d, -angle);
    decal(
      group,
      a > 0 ? "RING  ↑     HIGHWAY  →" : "←  HIGHWAY     ↑  RING",
      13,
      2.26,
      x + 0.2 * Math.sin(angle),
      7.85,
      z + 0.2 * Math.cos(angle),
      "#155844",
      "#fffbe9",
      59,
    ).rotation.y = angle;
  }
  // Break up long sight lines along the ramps without blocking cross streets.
  for (const a of [-1, 1]) {
    for (let s = 355; s < 675; s += 14) {
      if (
        Math.abs(s - R) < 25 ||
        Math.abs(s - 486) < 8 ||
        Math.abs(s - 556) < 8
      )
        continue;
      b.plants.push([a * 19, -0.18, -s, 7 + 2 * Math.sin(s * 0.18), 0]);
      if (s % 28 === 19) {
        b.geo(rodGeo, a * 11.6, 3.56, -s, 0.11, 7.12, 0.11, 0x37444a);
        b.box(a * 10.78, 7.12, -s, 1.87, 0.13, 0.25, 0x34484a);
        lit.box(a * 10.1, 7, -s, 0.76, 0.11, 0.23, 0xffecb5);
      }
      b.box(a * 10.32, 0.16, -s, 0.44, 0.38, 12, 0x817b6d);
      for (let j = -5; j <= 5; j += 2)
        b.box(
          a * 10.32,
          0.19,
          j - s,
          0.46,
          0.39,
          1,
          j % 4 === 1 ? 0xf3c356 : 0x443f39,
        );
    }
  }
  const mesh = place(group, shape(points, indices, uv), asphalt);
  mesh.receiveShadow = true;
  const r = random(seed + 1237 * side);
  b.soil.quad(
    [-346, -0.09, -346],
    [346, -0.09, -346],
    [870, -0.09, -870],
    [-870, -0.09, -870],
    0xa9b678,
  );
  for (let i = 0; i < 220; i++) {
    const x = r() * 940 - 470,
      s = 357 + r() * 269;
    if (
      Math.abs(x) > s - 10 ||
      Math.abs(Math.hypot(x, s) - R) < 23 ||
      streets.some((u) => Math.abs(feeder(u, s, side) - x) < 24)
    )
      continue;
    b.plants.push([x, -0.21, -s, 6 + 6 * r(), 0]);
  }
  for (let i = 0; i < 40; i++) {
    const a = ((r() - 0.5) * Math.PI) / 2,
      rad = R + 78 + r() * 70;
    if (Math.abs(a) < 0.09) continue;
    const h = 7 + r() ** 2 * 48,
      x = rad * Math.sin(a),
      z = -rad * Math.cos(a);
    b.box(x, h * 0.5, z, 18, h, 18, 0xae9887, -a);
    b.glass.box(x, h * 0.56, z, 18.5, h * 0.77, 18.5, 0x507284, -a);
    for (let l = 5; l < h; l += 5) b.box(x, l, z, 19, 0.85, 19, 0xe4d6bd, -a);
  }
}
