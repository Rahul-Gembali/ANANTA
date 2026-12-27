import { trafficAuto } from "./heritage";
import { T, box, metal, basic, shade, clean } from "./mesh";
import { clamp, impact, nearest, rand, Road } from "./drive.ts";
// @traffic/lanes — two lanes per direction, grid cars alternate at timed intersections
export function traffic(scene: T.Scene) {
  let fleet = [];
  function reset() {
    for (let q of fleet) clean(q.obj);
    fleet = [];
  }
  function create(i) {
    let obj = new T.Group(),
      col = metal(
        [0xbbbfca, 0x9f3324, 0xc9963b, 0x273f4c, 0x768898, 0xf4eae1][i % 6],
      ),
      black = metal(0x151922),
      back = basic(0xd22218),
      front = basic(0xffe6ba);
    if (i % 4 === 0) {
      trafficAuto(obj);
      shade(obj, 2.6, 4.3, 0.035);
      scene.add(obj);
      return obj;
    }
    let van = i % 5 === 2;
    box(obj, col, 0, 0.589, 0, 1.85, 0.77, 4.3).castShadow = true;
    box(
      obj,
      black,
      0,
      van ? 1.38 : 1.11,
      0.24,
      1.61,
      van ? 0.95 : 0.57,
      van ? 3.43 : 2.7,
    );
    box(obj, col, 0, van ? 1.89 : 1.42, 0.24, 1.66, 0.12, van ? 3.6 : 2.7);
    for (let d of [-1, 1]) {
      box(obj, back, d * 0.644, 0.71, 2.159, 0.43, 0.145, 0.04);
      box(obj, front, d * 0.644, 0.71, -2.159, 0.43, 0.145, 0.04);
      for (let z of [-1.32, 1.32])
        box(obj, black, 0.835 * d, 0.32, z, 0.27, 0.64, 0.67);
    }
    shade(obj, 3.4, 6.3, 0.04);
    scene.add(obj);
    return obj;
  }
  function update(p, road: Road, o, dt, ox, os, t) {
    const count = o.traffic * 3;
    if (count === 0) {
      if (fleet.length) reset();
      return;
    }
    for (let i = fleet.length; i < count; i++) {
      const d = i % 2 === 0 ? 1 : -1,
        cross = road.city && i % 4 > 1,
        lane = -d * (i % 4 >= 2 ? 6.45 : 2.19);
      const start = cross ? p.x : p.s;
      fleet.push({
        obj: create(i),
        d,
        cross,
        lane,
        u: start + (i % 2 ? 110 : 73) + Math.floor(i / 2) * 52,
        base: road.city
          ? nearest(cross ? p.s : p.x) + 112 * ((Math.floor(i / 4) % 3) - 1)
          : 0,
        speed: 8,
        pace: 0.65 + rand(i + 93) * 0.56,
      });
    }
    for (let i = 0; i < fleet.length; i++) {
      let q = fleet[i];
      q.obj.visible = i < count;
      if (!q.obj.visible) continue;
      const center = q.cross ? p.x : p.s;
      if (Math.abs(q.u - center) > 350 || (road.city && Math.abs(q.u) > 341)) {
        q.u = center + (q.d > 0 ? -1 : 1) * (185 + ((i * 21) % 150));
        if (road.city) {
          q.u = clamp(q.u, -330, 330);
          q.base = clamp(
            nearest(q.cross ? p.s : p.x) + 112 * ((i % 3) - 1),
            -336,
            336,
          );
        }
      }
      let goal = (o.trafficSpeed / 3.6) * q.pace * (road.city ? 0.58 : 1);
      for (let a of fleet)
        if (
          a !== q &&
          a.obj.visible &&
          a.lane === q.lane &&
          a.base === q.base &&
          a.cross === q.cross
        ) {
          let gap = (a.u - q.u) * q.d;
          if (gap > 0 && gap < 33)
            goal = Math.min(goal, Math.max(0, a.speed + (gap - 16) * 0.75));
        }
      if (road.city) {
        let to = (nearest(q.u) - q.u) * q.d;
        if (to > 12 && to < 39 && t % 16 < 8 === q.cross)
          goal = Math.min(goal, (to - 12) * 0.73);
      }
      let px = q.cross ? -p.s : p.x,
        playerU = q.cross ? p.x : p.s;
      if (
        Math.abs(
          px -
            (road.city ? (q.cross ? -q.base : q.base) : road.x(q.u)) -
            q.lane,
        ) < 1.9 &&
        (playerU - q.u) * q.d > 0
      )
        goal = Math.min(goal, Math.max(0, Math.abs(playerU - q.u) - 6));
      q.speed += clamp(goal - q.speed, -9 * dt, 3 * dt);
      q.u += dt * q.d * q.speed;
      const base = road.city ? q.base : road.x(q.u);
      let x = q.cross ? q.u : base + q.lane,
        s = q.cross ? base - q.lane : q.u;
      q.obj.position.set(x - ox, road.y(s), os - s);
      q.obj.rotation.order = "YXZ";
      q.obj.rotation.y =
        -(q.cross ? Math.PI / 2 : road.yaw(s)) + (q.d < 0 ? Math.PI : 0);
      q.obj.rotation.x = road.pitch(s) * q.d;
      if (
        Math.abs(x - p.x) < (q.cross ? 3 : 1.86) &&
        Math.abs(s - p.s) < (q.cross ? 3 : 4.2) &&
        !p.cool
      ) {
        impact(p, Math.abs(p.v - q.speed * q.d) + 3, o.damage);
        p.v *= -0.23;
        q.speed *= 0.6;
        let xx = p.x + Math.sign(p.x - x || 1) * 0.84;
        if (road.inside(xx, p.s)) p.x = xx;
      }
    }
  }
  return { reset, update };
}
