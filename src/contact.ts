// @physics/contact — position in world metres, velocity in each vehicle's frame.
import type { Road } from "./drive.ts";
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export type Body = {
  x: number;
  s: number;
  yaw: number;
  v: number;
  side: number;
  spin: number;
  yawRate?: number;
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
  hull(2.4, 8.4, 8500),
  hull(2.35, 7.2, 6200),
  hull(0.84, 2.1, 255),
];

// Minimum separating axis of two oriented rectangles. Never suppress separation
// on a damage cooldown. The return value is closing speed along the normal.
export type Contact = { x: number; z: number; deltaV: number; scrape?: number };
export function resolve(
  a: Body,
  ha: Hull,
  b: Body,
  hb: Hull,
  road?: Road,
  hit?: Contact,
  overlapOnly = false,
) {
  const dx = b.x - a.x,
    ds = b.s - a.s;
  if (dx * dx + ds * ds > 81) return 0;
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
  if (overlapOnly) return depth;
  const vaX = a.v * ax + a.side * az,
    vaS = a.v * az - a.side * ax;
  const vbX = b.v * bx + b.side * bz,
    vbS = b.v * bz - b.side * bx;
  // Clip the incident edge to the reference face. The centre of the
  // overlap gives a stable lever arm even when two bumpers are parallel.
  const tx = nz,
    ts = -nx;
  const distance = dx * nx + ds * nz,
    lateral = dx * tx + ds * ts;
  const forward =
    ha.halfLength * Math.abs(ax * nx + az * nz) +
    ha.halfWidth * Math.abs(az * nx - ax * nz) -
    depth * 0.5;
  // Intersect each box with the plane midway through penetration. Clip the
  // tangent interval against all four faces, including near-parallel bumpers.
  let lo = -Infinity,
    hi = Infinity;
  function clip(offset: number, slope: number, span: number, center: number) {
    if (Math.abs(slope) < 1e-8) return;
    const mid = center - offset / slope,
      range = span / Math.abs(slope);
    lo = Math.max(lo, mid - range);
    hi = Math.min(hi, mid + range);
  }
  function face(h: Hull, x: number, z: number, d: number, t: number) {
    const along = x * nx + z * nz,
      right = z * nx - x * nz;
    clip(along * d, -right, h.halfLength, t);
    clip(right * d, along, h.halfWidth, t);
  }
  face(ha, ax, az, forward, 0);
  face(hb, bx, bz, forward - distance, lateral);
  const across = (lo + hi) * 0.5;
  const rx = nx * forward + tx * across,
    rs = nz * forward + ts * across;
  const sx = rx - dx,
    ss = rs - ds;
  const ia = 3 / (ha.mass * (ha.halfWidth ** 2 + ha.halfLength ** 2));
  const ib = 3 / (hb.mass * (hb.halfWidth ** 2 + hb.halfLength ** 2));
  const inv = 1 / ha.mass + 1 / hb.mass;
  const an = rs * nx - rx * nz,
    bn = ss * nx - sx * nz,
    at = rs * tx - rx * ts,
    bt = ss * tx - sx * ts;
  const wa = a.spin + (a.yawRate || 0),
    wb = b.spin + (b.yawRate || 0);
  const closing = (vaX - vbX) * nx + (vaS - vbS) * nz + wa * an - wb * bn;
  const share = hb.mass / (ha.mass + hb.mass);
  let push = (depth + 0.002) * share;
  if (road && !road.inside(a.x - nx * push, a.s - nz * push)) push = 0;
  a.x -= nx * push;
  a.s -= nz * push;
  b.x += nx * (depth + 0.002 - push);
  b.s += nz * (depth + 0.002 - push);
  if (closing <= 0) return 0;
  // Low speed contacts settle. At high speed more energy goes into crush.
  const rebound =
    (0.155 - 0.096 * clamp((closing - 10) / 36)) * clamp((closing - 1) / 8);
  // Joint 2x2 effective mass. A tangential impulse also changes the
  // separating velocity of a corner. Re-solve when friction reaches its limit.
  const kn = inv + ia * an * an + ib * bn * bn;
  const kt = inv + ia * at * at + ib * bt * bt;
  const cross = ia * an * at + ib * bn * bt;
  const tangent = (vaX - vbX) * tx + (vaS - vbS) * ts + wa * at - wb * bt;
  const normal = closing * (1 + rebound);
  const det = kn * kt - cross * cross;
  let impulse = (normal * kt - tangent * cross) / det;
  let shear = (tangent * kn - normal * cross) / det;
  const friction = 0.23;
  if (Math.abs(shear) > friction * impulse) {
    const ratio = friction * Math.sign(shear);
    impulse = normal / (kn + ratio * cross);
    shear = ratio * impulse;
  }
  const ix = nx * impulse + tx * shear,
    iz = nz * impulse + ts * shear;
  a.v -= (ix * ax + iz * az) / ha.mass;
  a.side -= (ix * az - iz * ax) / ha.mass;
  b.v += (ix * bx + iz * bz) / hb.mass;
  b.side += (ix * bz - iz * bx) / hb.mass;
  a.spin = clamp(wa - ia * (an * impulse + at * shear), -2.3, 2.3);
  b.spin = clamp(wb + ib * (bn * impulse + bt * shear), -2.3, 2.3);
  if (a.yawRate !== undefined) a.yawRate = 0;
  if (b.yawRate !== undefined) b.yawRate = 0;
  if (hit) {
    const front = nx * ax + nz * az,
      right = nx * az - nz * ax;
    const lateralHit = Math.abs(right) > Math.abs(front);
    hit.x = lateralHit
      ? Math.sign(right)
      : clamp((rx * az - rs * ax) / ha.halfWidth, -0.96, 0.96);
    hit.z = lateralHit
      ? clamp(-(rx * ax + rs * az) / ha.halfLength, -0.96, 0.96)
      : -Math.sign(front);
    hit.deltaV = Math.hypot(impulse, shear) / ha.mass;
    hit.scrape = Math.abs(tangent);
  }
  return closing;
}
