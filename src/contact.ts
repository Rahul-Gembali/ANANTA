// @physics/contact — position in world metres, velocity in each vehicle's frame.
import { clamp, type Road } from "./drive.ts";
export type Body = {
  x: number;
  s: number;
  yaw: number;
  v: number;
  side: number;
  spin: number;
};
export type Hull = { halfWidth: number; halfLength: number; mass: number };
export const hull = (width: number, length: number, mass: number): Hull => ({
  halfWidth: width / 2,
  halfLength: length / 2,
  mass,
});
export const playerHulls = [
  hull(2.12, 4.38, 1590),
  hull(2.05, 4.6, 1390),
  hull(2.12, 4.64, 1980),
  hull(2.06, 4.59, 1470),
  hull(2.09, 4.72, 1870),
];
export const trafficHulls = [
  hull(1.81, 4.46, 1310),
  hull(2.04, 4.82, 2110),
  hull(1.76, 3.85, 1180),
  hull(1.91, 4.68, 1540),
  hull(1.99, 4.43, 1490),
  hull(1.86, 4.61, 1460),
  hull(1.52, 2.6, 520),
];

// Minimum separating axis of two oriented rectangles. Never suppress separation
// on a damage cooldown. The return value is closing speed along the normal.
export function resolve(a: Body, ha: Hull, b: Body, hb: Hull, road?: Road) {
  const dx = b.x - a.x,
    ds = b.s - a.s;
  if (dx * dx + ds * ds > 36) return 0;
  const ax = Math.sin(a.yaw),
    az = Math.cos(a.yaw),
    bx = Math.sin(b.yaw),
    bz = Math.cos(b.yaw);
  let depth = Infinity,
    nx = 0,
    nz = 0;
  for (const [x, z] of [
    [ax, az],
    [az, -ax],
    [bx, bz],
    [bz, -bx],
  ]) {
    const distance = x * dx + z * ds;
    const overlap =
      ha.halfLength * Math.abs(ax * x + az * z) +
      ha.halfWidth * Math.abs(az * x - ax * z) +
      hb.halfLength * Math.abs(bx * x + bz * z) +
      hb.halfWidth * Math.abs(bz * x - bx * z) -
      Math.abs(distance);
    if (overlap <= 0) return 0;
    if (overlap < depth) {
      depth = overlap;
      nx = x * (distance < 0 ? -1 : 1);
      nz = z * (distance < 0 ? -1 : 1);
    }
  }
  const vaX = a.v * ax + a.side * az,
    vaS = a.v * az - a.side * ax;
  const vbX = b.v * bx + b.side * bz,
    vbS = b.v * bz - b.side * bx;
  const closing = (vaX - vbX) * nx + (vaS - vbS) * nz;
  const share = hb.mass / (ha.mass + hb.mass);
  let push = (depth + 0.002) * share;
  if (road && !road.inside(a.x - nx * push, a.s - nz * push)) push = 0;
  a.x -= nx * push;
  a.s -= nz * push;
  b.x += nx * (depth + 0.002 - push);
  b.s += nz * (depth + 0.002 - push);
  if (closing <= 0) return 0;
  // Inelastic impact. Tangential friction is bounded to preserve glancing motion.
  const normal = closing * (1 + 0.13 * clamp((closing - 1) / 9));
  const shear = clamp(
    ((vaX - vbX) * nz - (vaS - vbS) * nx) * 0.28,
    -0.24 * normal,
    0.24 * normal,
  );
  const ix = nx * normal + nz * shear,
    iz = nz * normal - nx * shear;
  a.v -= share * (ix * ax + iz * az);
  a.side -= share * (ix * az - iz * ax);
  b.v += (1 - share) * (ix * bx + iz * bz);
  b.side += (1 - share) * (ix * bz - iz * bx);
  const twist = clamp((dx * nz - ds * nx) * closing * 0.044, -1.45, 1.45);
  a.spin = clamp(a.spin + twist * share, -1.6, 1.6);
  b.spin = clamp(b.spin + twist * (1 - share), -1.6, 1.6);
  return closing;
}
