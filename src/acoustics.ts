import { biome, clamp, type Driver, type Road } from "./drive.ts";
import { waypoint } from "./districts.ts";

export function tunnel(j: number, road: Road) {
  return (
    j % 9 === 3 &&
    biome(j * 80, road.id, road.seed) === 1 &&
    waypoint(j, road.seed) < 0
  );
}
export function acousticZone(p: Driver, road: Road) {
  const j = Math.floor(p.s / 80),
    d = p.s - j * 80;
  return tunnel(j, road) ? clamp(Math.min(d + 1, 64 - d) / 6) : 0;
}
// Mix only the closest voices. Reuse each source as a car passes on either side.
export function neighbours(p: Driver, cars: any[], voices: any[]) {
  const sn = Math.sin(p.yaw),
    cs = Math.cos(p.yaw);
  for (const channel of voices) channel.dist = Infinity;
  for (const q of cars) {
    const dx = q.x - p.x,
      ds = q.s - p.s,
      dist = dx * dx + ds * ds;
    if (dist > 52 * 52) continue;
    let slot = voices.find((a) => a.q === q);
    if (!slot) slot = voices.reduce((a, b) => (a.dist > b.dist ? a : b));
    if (slot.dist <= dist) continue;
    slot.q = q;
    slot.dist = dist;
  }
  for (const a of voices) {
    if (!Number.isFinite(a.dist)) {
      a.q = null;
      a.level = 0;
      continue;
    }
    const q = a.q,
      x = q.x - p.x,
      s = q.s - p.s,
      d = Math.sqrt(a.dist);
    const vx = p.v * sn + p.side * cs - q.v * Math.sin(q.yaw),
      vs = p.v * cs - p.side * sn - q.v * Math.cos(q.yaw);
    const radial = (vx * x + vs * s) / Math.max(d, 1);
    a.pitch = 343 / (343 - clamp(radial, -125, 125));
    a.pan = clamp((x * cs - s * sn) / Math.max(4, d * 0.53), -1, 1);
    a.speed = Math.hypot(vx, vs);
    a.level = (1 - d / 52) ** 2 / (1 + 0.055 * d);
  }
}
