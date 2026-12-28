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
]);
export function avenuePath(kind: number) {
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const y =
      t * 112 +
      (kind === 3
        ? -12 * Math.sin(Math.PI * t)
        : (Math.abs(kind) === 2 ? 13 : 5) * Math.sin(2 * Math.PI * t));
    return [t * 112, kind > 0 ? y : 112 - y];
  });
}
const paths = new Map([1, -1, 2, -2, 3].map((k) => [k, avenuePath(k)]));
export function onAvenue(x: number, s: number) {
  const i = Math.floor(x / 112),
    j = Math.floor(s / 112);
  const line = paths.get(avenues.get(i + "," + j));
  if (!line) return false;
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
    if ((a + t * dx - x) ** 2 + (b + t * ds - s) ** 2 < 7.3 ** 2) return true;
  }
  return false;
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
