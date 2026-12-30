// Route ribs in city block coordinates. The same centre lines drive pavement,
// the minimap and the drivable corridors. Coordinates increase northward.
export const avenues = new Map<string, number>([
  ["0,0", 3],
  ["1,1", 2],
  ["2,2", 1],
  ["-2,0", -2],
  ["-3,1", -1],
  ["-2,-2", 1],
  ["1,-2", -1],
  ["2,-3", -2],
  ["-3,-1", 4],
  ["-2,2", -4],
  ["0,2", 5],
  ["1,0", -5],
  ["-1,-3", 4],
  ["2,-1", 5],
  ["-3,-3", -5],
]);
export function avenuePath(kind: number) {
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const y =
      t * 112 +
      (Math.abs(kind) >= 4
        ? (Math.abs(kind) === 4 ? -1 : 1) *
          Math.sin(Math.PI * t) *
          (15 + 6 * Math.cos(Math.PI * t))
        : kind === 3
          ? -12 * Math.sin(Math.PI * t)
          : (Math.abs(kind) === 2 ? 13 : 5) * Math.sin(2 * Math.PI * t));
    return [t * 112, kind > 0 ? y : 112 - y];
  });
}
const paths = new Map(
  [1, -1, 2, -2, 3, 4, -4, 5, -5].map((k) => [k, avenuePath(k)]),
);
export function onAvenue(x: number, s: number) {
  return avenueDistance(x, s) < 7.3;
}
function avenueDistance(x: number, s: number) {
  const i = Math.floor(x / 112),
    j = Math.floor(s / 112);
  const line = paths.get(avenues.get(i + "," + j));
  if (!line) return Infinity;
  let best = Infinity;
  x -= i * 112;
  s -= j * 112;
  for (let k = 1; k < line.length; k++) {
    const [a, b] = line[k - 1],
      [u, v] = line[k],
      dx = u - a,
      ds = v - b;
    const t = Math.max(
      0,
      Math.min(1, ((x - a) * dx + (s - b) * ds) / (dx * dx + ds * ds)),
    );
    best = Math.min(best, (a + t * dx - x) ** 2 + (b + t * ds - s) ** 2);
  }
  return Math.sqrt(best);
}
export function waypoint(j: number, seed: number) {
  // Exactly one distinctive stop per band with a gap of at least 400 m.
  const band = Math.floor(j / 10);
  const hash = (q: number) => {
    let x = Math.imul(q ^ seed, 0x45d9f3b);
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    return (x ^ (x >>> 16)) >>> 0;
  };
  if (j - 10 * band !== 2 + (hash(band) % 6)) return -1;
  // Draw alternating groups from the seed. A change of stride or direction
  // in successive groups breaks the fixed shop order. Anchor each group's
  // first entry to avoid the same stop twice across a group boundary.
  const group = Math.floor(band / 7),
    stride = 1 + (hash(group + 147) % 6);
  return ((band - 7 * group) * stride + seed) % 7;
}

// Perimeter coordinates (u,v) = across, outward. Rotate a quarter turn per side.
export const ringRadius = 528,
  exitRadius = 592,
  edge = 336;
export const streets = [-336, -224, -112, 0, 112, 224, 336];
export function rotateRoad(u: number, v: number, side: number) {
  return [
    [u, v],
    [v, -u],
    [-u, -v],
    [-v, u],
  ][side];
}
export function junction(u: number) {
  return Math.sqrt(ringRadius ** 2 - u * u);
}
export function feeder(u: number, v: number, side: number) {
  if (!u || Math.abs(u) === edge || v <= edge) return u;
  const t = (v - edge) / (junction(u) - edge);
  if (t >= 1) return u;
  const bend = Math.sin(1.17 * u + side * 2.1) * 22;
  return u + bend * Math.sin(Math.PI * t) ** 2;
}
export function cityExitAt(x: number, s: number, north: number) {
  if (Math.abs(x) <= 8.9 && Math.abs(s) >= exitRadius) return s > 0 ? north : 6;
  if (Math.abs(s) <= 8.9 && Math.abs(x) >= exitRadius) return x > 0 ? 1 : 0;
  return -1;
}
// Signed clearance to the pavement edge, keeping every intersection open.
// The conservative centre test also provides a safe recovery and AI corridor.
export function cityMargin(x: number, s: number) {
  const v = Math.max(Math.abs(x), Math.abs(s));
  if (v <= edge + 9) {
    const grid =
      10 -
      Math.min(
        Math.abs(x - Math.round(x / 112) * 112),
        Math.abs(s - Math.round(s / 112) * 112),
      );
    return grid > 4 ? grid : Math.max(grid, 8.4 - avenueDistance(x, s));
  }
  const r = Math.hypot(x, s),
    ring = 11 - Math.abs(r - ringRadius);
  const ramp = 10 - Math.min(Math.abs(x), Math.abs(s));
  if (r > ringRadius) return Math.max(ring, ramp);
  const side = Math.abs(x) > Math.abs(s) ? (x > 0 ? 1 : 3) : s > 0 ? 0 : 2;
  const u = [x, -s, -x, s][side],
    line = Math.round(u / 112) * 112;
  return Math.abs(line) > edge
    ? ring
    : Math.max(ring, 10 - Math.abs(u - feeder(line, v, side)));
}
export function cityRoad(x: number, s: number) {
  return (
    Math.max(Math.abs(x), Math.abs(s)) < exitRadius &&
    cityMargin(x, s) >= 1.1 - 1e-9
  );
}
export function cityRecovery(x: number, s: number, yaw: number) {
  const r = Math.hypot(x, s);
  if (Math.abs(r - ringRadius) <= 10) {
    const a = Math.atan2(s, -x);
    return {
      x: (x * ringRadius) / r,
      s: (s * ringRadius) / r,
      yaw: a + (Math.cos(a - yaw) < 0 ? Math.PI : 0),
    };
  }
  const v = Math.max(Math.abs(x), Math.abs(s));
  if (v > edge) {
    const side = Math.abs(x) > Math.abs(s) ? (x > 0 ? 1 : 3) : s > 0 ? 0 : 2;
    const u = Math.round([x, -s, -x, s][side] / 112) * 112;
    const [px, ps] = rotateRoad(feeder(u, v, side), v, side);
    const a =
      (side * Math.PI) / 2 +
      Math.atan((feeder(u, v + 1, side) - feeder(u, v - 1, side)) / 2);
    return { x: px, s: ps, yaw: a + (Math.cos(a - yaw) < 0 ? Math.PI : 0) };
  }
  const a = Math.round(x / 112) * 112,
    b = Math.round(s / 112) * 112;
  return Math.abs(x - a) <= Math.abs(s - b)
    ? { x: a - 2.1, s, yaw: 0 }
    : { x, s: b + 2.1, yaw: Math.PI / 2 };
}
