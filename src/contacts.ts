import { playerHulls, trafficHulls, resolve, type Body } from "./contact.ts";
import { confine } from "./edges.ts";
import {
  clamp,
  impact,
  type Driver,
  type Road,
  type defaults,
} from "./drive.ts";

type Car = Body & {
  id: number;
  ghost: boolean;
  reaction: number;
  brake: number;
};

// Cut a 10 ms frame into smaller steps only near fast contacts. The relative
// displacement includes corner motion during a spin. Both drivers advance on
// the same clock, not just the faster one.
export function subdivisions(p: Driver, traffic: Car[], enabled: boolean) {
  let speed = 0;
  for (let i = 0; i < traffic.length; i++) {
    const a = traffic[i];
    const va = Math.hypot(a.v, a.side) + 3 * Math.abs(a.spin);
    if (enabled && (a.x - p.x) ** 2 + (a.s - p.s) ** 2 < 121)
      speed = Math.max(
        speed,
        va + Math.hypot(p.v, p.side) + 3 * Math.abs(p.spin + p.yawRate),
      );
    for (let j = 0; j < i; j++) {
      const b = traffic[j];
      if ((a.x - b.x) ** 2 + (a.s - b.s) ** 2 < 121)
        speed = Math.max(
          speed,
          va + Math.hypot(b.v, b.side) + 3 * Math.abs(b.spin),
        );
    }
  }
  return clamp(Math.ceil(speed / 32), 1, 8);
}

// Alternate the order of the constraint sweeps for a chain of cars against
// a rail. Quiet frames finish after the broad phase. Damage follows the
// strongest contact, independent of the number of solver iterations.
export function contacts(
  p: Driver,
  fleet: Car[],
  road: Road,
  o: typeof defaults,
) {
  const h = playerHulls[o.car];
  const contact = { x: 0, z: 0, deltaV: 0, scrape: 0 };
  let strongest = 0,
    hx = 0,
    hz = 0,
    scrape = 0;
  const count = fleet.length;
  for (let pass = 0; pass < 24; pass++) {
    let active = false;
    for (let index = 0; index < count; index++) {
      const i = pass % 2 ? count - 1 - index : index;
      const q = fleet[i],
        hull = trafficHulls[q.id];
      for (let k = index + 1; k < count; k++) {
        const b = fleet[pass % 2 ? count - 1 - k : k];
        if ((q.x - b.x) ** 2 + (q.s - b.s) ** 2 > 81) continue;
        const priorX = q.x,
          priorS = q.s;
        const closing = resolve(q, hull, b, trafficHulls[b.id]);
        if (q.x !== priorX || q.s !== priorS) active = true;
        if (closing > 4)
          q.reaction = b.reaction = clamp(closing * 0.023, 0.16, 0.8);
      }
      if (!o.collisions || q.ghost) {
        q.ghost = resolve(p, h, q, hull, undefined, undefined, true) > 0;
        continue;
      }
      if ((q.x - p.x) ** 2 + (q.s - p.s) ** 2 > 81) continue;
      const x = q.x,
        s = q.s;
      const hit = resolve(p, h, q, hull, road, contact);
      if (q.x !== x || q.s !== s) active = true;
      if (hit > 1.25) {
        q.brake = 0.8;
        q.reaction = clamp(hit * 0.027, 0.15, 0.88);
      }
      if (hit > 0 && contact.scrape > 4)
        p.scrape = Math.max(
          p.scrape,
          clamp(contact.scrape / 22) * clamp(hit * 3),
        );
      if (hit > 0 && contact.deltaV > strongest) {
        strongest = contact.deltaV;
        hx = contact.x;
        hz = contact.z;
        scrape = contact.scrape;
      }
    }
    // Displaced vehicles still have to respect sidewalks and barriers. Check
    // the first pass too, when a vehicle can be coasting away from a crash.
    for (const q of fleet) {
      if (!active && q.reaction <= 0 && Math.abs(q.side) < 0.5) continue;
      const edge = confine(q, road, trafficHulls[q.id]);
      if (edge && edge.force > 2) q.reaction = Math.max(q.reaction, 0.22);
    }
    if (!active) break;
    const wall = confine(p, road, h, o.collisions, o.cityExit);
    if (wall && wall.force > strongest) {
      strongest = wall.force;
      hx = wall.x;
      hz = wall.z;
      scrape = wall.scrape;
    }
  }
  if (strongest > 1.25) impact(p, strongest, o.damage, hx, hz, scrape);
}
