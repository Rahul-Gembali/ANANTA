import test from "node:test";
import assert from "node:assert/strict";
import {
  drive,
  Road,
  initial,
  defaults,
  biome,
  impact,
  nearest,
} from "../src/drive.ts";
const go = { turn: 0, gas: 1, brake: 0, hand: false };
test("world: deterministic far from origin, smooth elevation and bounded curve", () => {
  const road = new Road(6),
    copy = new Road(6);
  const visited = new Set();
  for (let s = -250000; s < 250000; s += 37) {
    visited.add(biome(s, 6));
    assert.equal(road.x(s), copy.x(s));
    assert.ok(Math.abs(road.pitch(s)) < 0.09);
    assert.ok(Math.abs(road.yaw(s + 1) - road.yaw(s)) < 0.013);
  }
  assert.equal(visited.size, 5);
});
test("city: side streets are open, buildings and outer bounds solid", () => {
  const road = new Road(3);
  assert.ok(road.inside(65, 112));
  assert.ok(!road.inside(65, 86));
  assert.ok(road.inside(346, 0) && !road.inside(346, 58));
});
test("drive: acceleration, braking, reverse and handbrake", () => {
  const road = new Road(3),
    p = initial(road);
  for (let i = 0; i < 270; i++) drive(p, road, defaults, go, 0.01);
  assert.ok(p.v > 15);
  for (let i = 0; i < 300; i++)
    drive(p, road, defaults, { ...go, brake: 1, gas: 0 }, 0.01);
  assert.ok(p.v < 0);
  for (let i = 0; i < 300; i++)
    drive(p, road, defaults, { ...go, gas: 0, hand: true }, 0.01);
  assert.ok(Math.abs(p.v) < 0.01);
});
test("damage can be disabled and impacts have a cooldown", () => {
  const p = initial(new Road());
  impact(p, 30, false);
  assert.equal(p.damage, 0);
  p.cool = 0;
  impact(p, 20, true);
  const before = p.damage;
  assert.ok(before > 0);
  impact(p, 20, true);
  assert.equal(before, p.damage);
});
test("two handling modes cover over 100 km each, crossing many floating origin shifts", () => {
  for (let physics of ["Arcade", "Semi-realistic"]) {
    const road = new Road(6),
      p = initial(road);
    for (let i = 0; i < 300000; i++) {
      drive(p, road, { ...defaults, physics, assist: 60, bendAssist: true }, go, 0.01);
      if (i % 1000 === 0) {
        assert.ok(road.inside(p.x, p.s));
        assert.ok(Math.abs(p.s - nearest(p.s, 500)) <= 250);
      }
    }
    assert.ok(p.s > 100000);
    assert.ok(Number.isFinite(p.x));
    assert.ok(p.damage <= 1);
  }
});
test("all five vehicles stay within their electronic limit", () => {
  for (let [car, max] of [296, 328, 243, 342, 356].entries()) {
    const r = new Road(),
      p = initial(r);
    for (let i = 0; i < 5000; i++) {
      drive(p, r, { ...defaults, car }, go, 0.01);
      assert.ok(p.v <= max / 3.6 + 0.001);
    }
  }
});
test("highway exit requires a signed ramp and the automatic exit setting", () => {
  const road = new Road(3);
  for (let [x, enabled, expected] of [
    [2, true, true],
    [112, true, false],
    [2, false, false],
  ]) {
    const p = initial(road, 591.94);
    p.x = x;
    p.v = 16;
    drive(p, road, { ...defaults, cityExit: enabled }, go, 0.01);
    assert.equal(p.s >= 592, expected);
  }
});
test("Grand Tour recreates each set of environments across positive and negative distances", () => {
  const sequence = (seed) =>
    Array.from({ length: 100 }, (_, n) => biome((n - 50) * 1200, 6, seed));
  const a = sequence(23);
  assert.deepEqual(sequence(23), a);
  assert.notDeepEqual(sequence(28), a);
  for (let k = 0; k < a.length; k += 5)
    assert.equal(new Set(a.slice(k, k + 5)).size, 5);
  for (let k = 1; k < a.length; k++) assert.notEqual(a[k - 1], a[k]);
  assert.equal(biome(959.99, 6), 0);
  assert.equal(biome(960, 6), 1);
});
test("Grand Tour stays clear of the sea across widely separated seeds", () => {
  for (const seed of [1, 23, 278, 999]) {
    const road = new Road(6, seed);
    for (let s = -500000; s < 500000; s += 83) {
      assert.ok(road.y(s) > -8);
      assert.ok(Math.abs(road.yaw(s + 1) - road.yaw(s)) < 0.013);
      assert.ok(Math.abs(road.pitch(s)) < 0.09);
    }
  }
});
test("a stationary burnout raises engine speed while the handbrake holds the car", () => {
  const road = new Road(3);
  const p = initial(road);
  const start = p.s;
  for (let i = 0; i < 80; i++)
    drive(p, road, defaults, { ...go, hand: true }, 0.01);
  assert.equal(p.s, start);
  assert.equal(p.v, 0);
  assert.equal(p.wheel, 0);
  assert.ok(p.rearWheel > 20);
  assert.ok(p.rpm > 5500 && p.rpm < 6100);
  drive(p, road, defaults, go, 0.01);
  assert.ok(p.v > 0);
});
