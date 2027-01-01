import { cityMargin, exitRadius } from "./districts.ts";
import type { Road } from "./drive.ts";
import type { Body, Hull } from "./contact.ts";
import { railClearance, railSegment } from "./rail.ts";

const bound = (n: number, l: number, h: number) => Math.min(h, Math.max(l, n));
function clearance(road: Road, x: number, s: number) {
  if (road.city) return cityMargin(x, s);
  // Sweep against the actual straight four-metre rail segments.
  const base = railSegment * Math.floor(s / railSegment);
  const a = road.x(base),
    d = road.x(base + railSegment) - a;
  return railClearance - Math.abs(x - a - ((s - base) * d) / railSegment);
}
export type EdgeHit = { x: number; z: number; force: number; scrape: number };

// City curbs use the rounded footprint; highway rails use the complete OBB.
// Intersect the car edges with every rail joint they cross: a curved segment
// can enter the middle of an otherwise clear side, even with safe corners.
function highwayFootprint(road: Road, a: Body, half: number, len: number, sn: number, cs: number) {
  const corners = [[-half, -len], [half, -len], [half, len], [-half, len]];
  let gap = Infinity, right = 0, front = 0;
  const sample = (u: number, f: number) => {
    const value = clearance(road, a.x + cs * u + sn * f, a.s - sn * u + cs * f);
    if (value < gap) { gap = value; right = u; front = f; }
  };
  for (let i = 0; i < corners.length; i++) {
    const [u, f] = corners[i], [v, g] = corners[(i + 1) % corners.length];
    sample(u, f);
    const s0 = a.s - sn * u + cs * f, s1 = a.s - sn * v + cs * g;
    if (Math.abs(s1 - s0) < 1e-8) continue;
    for (let joint = railSegment * (Math.floor(Math.min(s0, s1) / railSegment) + 1); joint < Math.max(s0, s1); joint += railSegment) {
      const t = (joint - s0) / (s1 - s0);
      sample(u + (v - u) * t, f + (g - f) * t);
    }
  }
  return { gap, right, front };
}

// Contact against the road boundary.
// The rim of a junction is the union of its streets. This avoids phantom
// rail hits when merging, and allows the tail to swing wide in a drift.
export function confine(
  a: Body,
  road: Road,
  h: Hull,
  crash = true,
  exits = true,
): EdgeHit | undefined {
  let hardest: EdgeHit;
  const sn = Math.sin(a.yaw),
    cs = Math.cos(a.yaw);
  const radius = road.city ? 0.18 : 0,
    half = h.halfWidth - radius,
    len = h.halfLength - radius;
  const inset = road.city ? 1.1001 : 0;
  const end = road.city && !exits ? exitRadius - 0.001 : Infinity;
  for (let iter = 0; iter < 16; iter++) {
    let gap = clearance(road, a.x, a.s) - inset;
    const ramp = end - Math.max(Math.abs(a.x), Math.abs(a.s));
    if (gap > (road.city ? (len > 2.5 ? 4.5 : 2.65) : Math.hypot(half, len) * 1.6) && ramp >= 0) break;
    let right = 0,
      front = 0;
    // A sharp wedge between two streets can alternate between two contact
    // normals. Reserve the last iterations for the centre constraint.
    if (!road.city) ({ gap, right, front } = highwayFootprint(road, a, half, len, sn, cs));
    for (let i = 0; road.city && iter < 14 && i < 9; i++) {
      if (i === 4) continue;
      const u = ((i % 3) - 1) * half,
        f = (Math.floor(i / 3) - 1) * len;
      const value =
        clearance(road, a.x + cs * u + sn * f, a.s - sn * u + cs * f) - radius;
      if (value < gap) {
        gap = value;
        right = u;
        front = f;
      }
    }
    if (gap >= 0 && ramp >= 0) break;
    let nx = 0,
      ns = 0,
      grad = 1;
    if (ramp < gap) {
      gap = ramp;
      right = front = 0;
      if (Math.abs(a.x) > Math.abs(a.s)) nx = Math.sign(a.x);
      else ns = Math.sign(a.s);
    } else {
      const x = a.x + cs * right + sn * front,
        s = a.s - sn * right + cs * front;
      nx = clearance(road, x - 0.04, s) - clearance(road, x + 0.04, s);
      ns = clearance(road, x, s - 0.04) - clearance(road, x, s + 0.04);
      const magnitude = Math.hypot(nx, ns);
      if (magnitude < 1e-6) break;
      grad = Math.max(0.8, magnitude / 0.08);
      nx /= magnitude;
      ns /= magnitude;
    }
    const push = -gap / grad + 0.002;
    a.x -= nx * push;
    a.s -= ns * push;
    const lateral = nx * cs - ns * sn,
      forward = nx * sn + ns * cs;
    // If a whole bumper (or side) is flush, put the resultant at its centre.
    if (Math.abs(lateral) < 0.045) right = 0;
    if (Math.abs(forward) < 0.04) front = 0;
    const arm = front * lateral - right * forward;
    const normal = a.side * lateral + a.v * forward;
    const closing = normal + (crash ? arm * a.spin : 0);
    if (closing <= 0) continue;
    const tangent = a.v * lateral - a.side * forward;
    const bounce = crash
      ? (0.14 - 0.089 * bound(closing / 39, 0, 1)) *
        bound((closing - 1) / 6, 0, 1)
      : 0;
    const inertia = (h.halfWidth ** 2 + h.halfLength ** 2) / 3;
    const impulse =
      (closing * (1 + bounce)) / (1 + (crash ? (arm * arm) / inertia : 0));
    const shear = crash ? bound(tangent, -0.21 * impulse, 0.21 * impulse) : 0;
    a.v -= impulse * forward + shear * lateral;
    a.side -= impulse * lateral - shear * forward;
    if (crash) {
      a.spin = bound(a.spin - (impulse * arm) / inertia, -2.25, 2.25);
      if (!hardest || hardest.force < impulse) {
        const flank = Math.abs(lateral) > Math.abs(forward);
        hardest = {
          force: impulse,
          scrape: Math.abs(tangent),
          x: flank ? Math.sign(lateral) : bound(right / half, -0.95, 0.95),
          z: flank ? bound(-front / len, -0.95, 0.95) : -Math.sign(forward),
        };
      }
    }
  }
  return hardest;
}
