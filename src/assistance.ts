import type { Driver, Road } from "./drive.ts";
import { ringRadius } from "./districts.ts";
const bound = (n: number, l: number, h: number) => Math.max(l, Math.min(h, n));

// Compute a speed envelope from the bends ahead and available tyre grip.
// Cache by distance, not frame count. A held steering input always overrides it.
function bendSpeed(road: Road, s: number, mu: number) {
  let square = Infinity;
  const lateral = mu * 0.61,
    braking = mu * 0.43;
  const step = 12;
  let last = road.yaw(s - step);
  for (let d = 0; d <= 415; d += step) {
    if (2 * braking * Math.max(0, d - 24) > square) break;
    const yaw = road.yaw(s + d),
      curve = Math.abs(yaw - last) / step;
    square = Math.min(
      square,
      lateral / Math.max(curve, 0.00001) + 2 * braking * Math.max(0, d - 24),
    );
    last = yaw;
  }
  return Math.sqrt(square);
}
export function guidance(
  p: Driver,
  road: Road,
  mu: number,
  assist: number,
  slow: boolean,
  manual: boolean,
) {
  const v = p.v;
  let rate = 0,
    limit = Infinity,
    engaged = false;
  if (
    assist > 0 &&
    v > 3 &&
    !manual &&
    p.drift < 0.05 &&
    Math.abs(p.spin) < 0.22
  ) {
    const strength = Math.min(1, assist / 60);
    const heading = p.yaw + Math.atan2(p.side, v) * 0.8;
    if (road.city) {
      const error = Math.hypot(p.x, p.s) - ringRadius;
      if (Math.abs(error) < 9.9) {
        const a = Math.atan2(p.s, -p.x);
        const d = Math.cos(a - p.yaw) > 0 ? 1 : -1;
        const delta = a + (d < 0 ? Math.PI : 0) - heading;
        const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
        if (Math.abs(angle) < 0.48) {
          rate =
            (angle + d * error * 0.019) * assist * 0.055 +
            ((d * v) / ringRadius) * strength;
          if (slow) limit = Math.sqrt(mu * 0.8 * ringRadius);
          engaged = true;
        }
      }
    } else {
      const yaw = road.yaw(p.s);
      const diff = yaw - heading,
        angle = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(angle) < 0.7) {
        const gap = p.x - road.x(p.s);
        if (!p.tracking) {
          p.lane = bound(gap, -6, 6);
          p.limitAt = Infinity;
        }
        const advance = Math.max(4, v * Math.cos(yaw) * 0.18);
        const follow =
          ((road.yaw(p.s + advance) - yaw) * v * Math.cos(yaw)) / advance;
        const error = bound(
          ((gap - p.lane) * Math.cos(yaw)) / Math.max(13, v * 0.72),
          -0.26,
          0.26,
        );
        rate = (angle - error) * assist * 0.065 + follow * strength;
        if (slow) {
          if (Math.abs(p.s - p.limitAt) > 4) {
            p.limitAt = p.s;
            p.bendLimit = bendSpeed(road, p.s, mu);
          }
          limit = p.bendLimit;
        }
        engaged = true;
      }
    }
  }
  p.tracking = engaged;
  const target = Number.isFinite(limit)
    ? bound((v - limit) * 2.5, -20, mu * 0.74)
    : -Infinity;
  p.bendBrake = target > 0 ? target : 0;
  return { rate, cap: -target, engaged };
}
