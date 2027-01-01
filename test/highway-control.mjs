import test from "node:test";
import assert from "node:assert/strict";
import { defaults, drive, initial, Road } from "../src/drive.ts";
import { playerHulls, trafficHulls } from "../src/contact.ts";
import { confine } from "../src/edges.ts";
import { railClearance, railSegment } from "../src/rail.ts";
import { manualSteering } from "../src/preferences.ts";
import { beginRouteTransition, advanceRouteTransition } from "../src/routeTransition.ts";

const gas = { gas: 1, turn: 0, brake: 0, hand: false };
const centre = (r, s) => {
  const a = Math.floor(s / railSegment) * railSegment;
  return r.x(a) + (r.x(a + railSegment) - r.x(a)) * (s - a) / railSegment;
};

// Independently sample all four edges (including corners and rail joints).
function assertWithinRail(r, p, h) {
  for (let i = 0; i <= 40; i++) {
    const k = i / 20 - 1;
    for (const [u, f] of [
      [h.halfWidth, k * h.halfLength], [-h.halfWidth, k * h.halfLength],
      [k * h.halfWidth, h.halfLength], [k * h.halfWidth, -h.halfLength],
    ]) {
      const x = p.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * f;
      const s = p.s - Math.sin(p.yaw) * u + Math.cos(p.yaw) * f;
      assert.ok(Math.abs(x - centre(r, s)) <= railClearance + 0.003, "footprint penetrated rail");
    }
  }
}
test("old saved preferences and presets become manual once; explicit new choices survive", () => {
  assert.equal(defaults.assist, 0);
  assert.equal(defaults.bendAssist, false);
  const old = { assist: 60, bendAssist: true, abs: false, quality: "High" };
  assert.deepEqual(manualSteering(old), { ...old, steeringVersion: 2, assist: 0, bendAssist: false });
  const explicit = { ...old, steeringVersion: 2 };
  assert.deepEqual(manualSteering(explicit), explicit);
});
test("gas alone cannot steer around a highway curve, and manual input can hit either rail", () => {
  for (const physics of ["Arcade", "Semi-realistic"]) {
    const r = new Road(6);
    const o = { ...defaults, physics };
    const p = initial(r);
    p.v = 24;
    let hit = false;
    for (let i = 0; i < 2500 && !hit; i++) {
      drive(p, r, o, gas, 0.01);
      assert.equal(p.tracking, false);
      assert.equal(p.bendBrake, 0);
      hit = !!p.hit;
    }
    assert.ok(hit, physics + ": throttle should not follow the road");
    for (const sign of [-1, 1]) {
      const q = initial(r, 80);
      q.v = 20;
      for (let i = 0; i < 400 && !q.hit; i++) {
        drive(q, r, o, { ...gas, turn: sign }, 0.01);
        assert.equal(q.tracking, false);
      }
      assert.ok(q.hit, physics + ": deliberate impact");
      assertWithinRail(r, q, playerHulls[o.car]);
    }
  }
});
test("all car and truck hitboxes stay inside both curved rails, including joints and sideways impacts", () => {
  for (const seed of [1, 23, 71]) {
    const r = new Road(6, seed);
    for (const h of [...playerHulls, ...trafficHulls]) {
      for (const s of [0.01, 63.5, 127.99, 342.2, -64.1]) {
        for (const sign of [-1, 1]) {
          for (const angle of [0, 0.25, 0.7, 1.2, 1.57, 2.23, 3.1]) {
            const p = initial(r, s);
            p.x = centre(r, s) + sign * 9.72;
            p.yaw = r.yaw(s) + angle;
            p.v = 24;
            p.side = sign * 8;
            confine(p, r, h, true);
            assertWithinRail(r, p, h);
          }
        }
      }
    }
  }
});
test("route fade holds one opaque frame before swap and another before reveal", () => {
  const c = beginRouteTransition(2, 39, 100);
  assert.deepEqual(advanceRouteTransition(c, 100), { opacity: 0, swap: false, freeze: true, done: false });
  assert.equal(advanceRouteTransition(c, 330).swap, false);
  const swap = advanceRouteTransition(c, 346);
  assert.deepEqual(swap, { opacity: 1, swap: true, freeze: true, done: false });
  assert.deepEqual(advanceRouteTransition(c, 1000), { opacity: 1, swap: false, freeze: false, done: false });
  assert.equal(advanceRouteTransition(c, 1340).done, true);
  assert.equal(c.speed, 39);
});
