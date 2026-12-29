import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  Road,
  defaults,
  drive,
  impact,
  clearImpact,
} from "../src/drive.ts";
import { hull, resolve } from "../src/contact.ts";
const city = new Road(3),
  neutral = { turn: 0, gas: 0, brake: 0, hand: false };
function tick(p, input = {}, opts = {}, road = city) {
  drive(p, road, { ...defaults, ...opts }, { ...neutral, ...input }, 0.01);
}
test("coasting slows on a climb and the electric drivetrain regenerates on lift", () => {
  const hi = new Road(1),
    lo = new Road(1);
  hi.pitch = () => 0.05;
  lo.pitch = () => -0.05;
  const a = initial(hi),
    b = initial(lo),
    c = initial(lo);
  a.v = b.v = c.v = 18;
  tick(a, {}, {}, hi);
  tick(b, {}, {}, lo);
  tick(c, {}, { car: 4 }, lo);
  assert.ok(a.v < b.v && c.v < b.v);
});
test("rain extends stopping distance and reducing grip can be switched off", () => {
  function stop(weather, grip) {
    const p = initial(city);
    p.v = 28;
    for (let i = 0; i < 500 && p.v > 0; i++)
      tick(p, { brake: 1 }, { weather, grip });
    return p.s;
  }
  const dry = stop("Clear", true);
  assert.ok(stop("Rain", true) > dry * 1.2);
  assert.equal(stop("Rain", false), dry);
});
test("automatic shifts cut torque briefly while Vajra E stays in a single gear", () => {
  const a = initial(city),
    b = initial(city);
  a.v = b.v = 16;
  tick(a, { gas: 1 });
  tick(b, { gas: 1 }, { car: 4 });
  assert.equal(a.gear, 2);
  assert.ok(a.shift > 0);
  assert.equal(b.gear, 1);
  assert.equal(b.shift, 0);
  for (let i = 0; i < 28; i++) {
    tick(a, { gas: 1 });
    assert.equal(a.gear, 2);
  }
  assert.equal(a.shift, 0);
});
test("suspension compresses on impact then settles with no permanent lean", () => {
  const p = initial(city);
  impact(p, 23, true, 0.65, -1);
  for (let i = 0; i < 5; i++) tick(p);
  assert.ok(p.travel < 0 && p.tilt < 0 && p.roll > 0);
  for (let i = 0; i < 160; i++) tick(p);
  assert.ok(Math.abs(p.roll) + Math.abs(p.tilt) + Math.abs(p.travel) < 0.0001);
});
test("crashes off keeps the player inside a city street without bounce or damage", () => {
  const p = initial(city, 8.88);
  p.x = 36;
  p.v = 30;
  tick(p, {}, { collisions: false });
  assert.ok(city.inside(p.x, p.s) && p.v === 0 && p.spin === 0);
  assert.equal(p.damage, 0);
  assert.equal(p.hit, null);
  assert.equal(p.impact, 0);
});
test("disabling crashes removes transient feedback and retains existing dents for repair", () => {
  const p = initial(city);
  impact(p, 24, true, 0, -1);
  p.spin = 0.8;
  p.scrape = 0.9;
  const dents = structuredClone(p.dents);
  clearImpact(p);
  assert.deepEqual(p.dents, dents);
  assert.ok(!p.impact && !p.spin && !p.hit && !p.scrape);
});
test("overlap probe after ghost driving never applies an impulse", () => {
  const a = initial(city),
    b = initial(city, 1),
    h = hull(2, 4.4, 1500);
  a.v = 34;
  const before = structuredClone([a, b]);
  assert.ok(resolve(a, h, b, h, city, undefined, true) > 0);
  assert.deepEqual([a, b], before);
  b.s = 6;
  assert.equal(resolve(a, h, b, h, city, undefined, true), 0);
});
test("harder collisions dissipate a larger share of the closing velocity", () => {
  const h = hull(2, 4.4, 1500);
  function rebound(v) {
    const a = initial(city),
      b = initial(city, 4);
    a.v = v;
    resolve(a, h, b, h);
    return (b.v - a.v) / v;
  }
  assert.ok(rebound(50) < rebound(12));
});

import * as T from "three/webgpu";
import { panels } from "../src/damage.ts";
test("the rear plate stays fixed to its mount on a corner strike and resets on repair", () => {
  const body = new T.Group(),
    plate = new T.Group();
  plate.name = "plateMount";
  plate.position.set(0, 0.452, 2.172);
  const panel = new T.Mesh(new T.PlaneGeometry(0.52, 0.118));
  const backing = new T.Mesh(new T.BoxGeometry(0.56, 0.15, 0.035));
  plate.add(panel, backing);
  body.add(plate, new T.Mesh(new T.BoxGeometry()));
  const apply = panels(body, 2.19),
    original = panel.geometry.attributes.position.array.slice();
  apply([{ side: false, sign: 1, depth: 1, along: 0.43 }]);
  assert.ok(plate.position.z < 2.172 && plate.rotation.y > 0);
  assert.deepEqual(panel.geometry.attributes.position.array, original);
  apply([]);
  assert.equal(plate.position.z, 2.172);
  assert.equal(plate.rotation.y, 0);
});
