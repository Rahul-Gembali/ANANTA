import assert from "node:assert/strict";
import test from "node:test";
import { controller, signalAt, decide, movePilot } from "../src/pilot.ts";
import { acousticZone, neighbours, tunnel } from "../src/acoustics.ts";
import { Trip, validTrip } from "../src/trip.ts";
import { Recorder } from "../src/replay.ts";
import { Road, initial, defaults } from "../src/drive.ts";
import { resolve, trafficHulls } from "../src/contact.ts";
const city = new Road(3),
  hwy = new Road(1),
  p = initial(hwy, -1000);
function car(road, s = 0, lane = -6.16, v = 20, id = 0) {
  return {
    ...controller(),
    id,
    d: 1,
    cross: false,
    base: 0,
    x: road.x(s) + lane,
    s,
    v,
    yaw: road.yaw(s),
    spin: 0,
    side: 0,
    lane,
    targetLane: lane,
    pace: 1,
    ghost: false,
    reaction: 0,
    brake: 0,
  };
}
test("junction cycles provide amber and a clearance gap in both directions", () => {
  for (let i = 0; i < 2000; i++) {
    const t = i * 0.01;
    assert.ok(signalAt(t, true) === "red" || signalAt(t, false) === "red");
  }
  for (const cross of [true, false]) {
    const t = cross ? 10 : 0;
    assert.equal(signalAt(t, cross), "green");
    assert.equal(signalAt(t + 7, cross), "amber");
    assert.equal(signalAt(t + 9, cross), "red");
  }
});
test("approach red without crossing, start on green", () => {
  const q = car(city, 69, -2.16, 14);
  for (let k = 0; k < 500; k++) {
    if (k % 10 === 0) decide(q, [q], p, city, defaults, 11 + k / 100);
    movePilot(q, city, 0.01);
  }
  assert.ok(q.s < 100 && q.s > 91 && q.v < 0.6, JSON.stringify(q));
  decide(q, [q], p, city, defaults, 21);
  assert.ok(q.goal > 8);
});
test("passing signals early, then moves into a clear lane", () => {
  const a = car(hwy),
    b = car(hwy, 31, -6.16, 11);
  decide(a, [a, b], p, hwy, defaults, 2);
  assert.equal(a.indicator, 1);
  for (let k = 0; k < 380; k++) {
    if (k % 9 === 0) decide(a, [a, b], p, hwy, defaults, 2 + k * 0.01);
    b.goal = 11;
    movePilot(a, hwy, 0.01);
    movePilot(b, hwy, 0.01);
    if (k === 45) assert.equal(a.lane, -6.16);
    assert.equal(
      resolve(
        a,
        trafficHulls[0],
        b,
        trafficHulls[0],
        undefined,
        undefined,
        true,
      ),
      0,
    );
  }
  assert.ok(Math.abs(a.x - hwy.x(a.s) + 2.16) < 0.95, JSON.stringify(a));
});
test("a fast car behind, player alongside or passing off all block a lane change", () => {
  const b = car(hwy, 32, -6.16, 11),
    c = car(hwy, -33, -2.16, 41);
  for (const [fleet, player, o] of [
    [[b, c], p, defaults],
    [[b], initial(hwy), defaults],
    [[b], p, { ...defaults, passing: false }],
  ]) {
    const a = car(hwy);
    decide(a, fleet, player, hwy, o, 1);
    assert.equal(a.indicator, 0);
    assert.ok(a.goal < 20);
  }
});
test("city traffic anticipates a player cutting across the green", () => {
  const a = car(city, -25, -2.16, 16),
    other = initial(city, 0);
  other.x = -23;
  other.yaw = Math.PI / 2;
  other.v = 14;
  decide(a, [a], other, city, defaults, 2);
  assert.ok(a.goal < 15);
  assert.ok(a.emergency);
});
test("heavy vehicle bumper contacts use the extended broad phase", () => {
  const a = car(city, 0, -2.16, 16, 7),
    b = car(city, 7.97, -2.16, 7, 7);
  assert.ok(resolve(a, trafficHulls[7], b, trafficHulls[7]) > 8);
});
test("passing voices pan left and right with approach pitch, tunnel boundaries follow geometry", () => {
  const driver = initial(city);
  driver.x = 0;
  driver.v = 25;
  const voices = [{}, {}];
  neighbours(
    driver,
    [
      { ...driver, x: -4, s: 5, v: 0 },
      { ...driver, x: 4, s: -5, v: 0 },
    ],
    voices,
  );
  assert.ok(voices.find((a) => a.pan < 0).pitch > 1);
  assert.ok(voices.find((a) => a.pan > 0).pitch < 1);
  neighbours(driver, [], voices);
  assert.ok(voices.every((v) => v.level === 0));
  const j = Array.from({ length: 60 }, (_, i) => i).find((i) => tunnel(i, hwy));
  assert.equal(acousticZone(initial(hwy, j * 80 + 30), hwy), 1);
  assert.equal(acousticZone(initial(hwy, j * 80 + 74), hwy), 0);
});
test("trip clocks wait for launch, count one penalty and order stages", () => {
  const t = new Trip(),
    d = initial(hwy);
  assert.equal(validTrip([{ route: 3, km: 1 }]), false);
  t.start([
    { route: 1, km: 1 },
    { route: 5, km: 2 },
  ]);
  t.tick(d, 1);
  assert.equal(t.score, 0);
  d.v = 15;
  d.hit = {};
  t.tick(d, 1);
  t.tick(d, 1);
  assert.equal(t.score, 5);
  d.s = 1000;
  assert.equal(t.tick(d, 0.5), "leg");
  d.s = 2000;
  assert.equal(t.tick(d, 1), "finish");
  assert.deepEqual(t.splits, [5.5, 6.5]);
});
test("replay is bounded, interpolates motion and preserves independent dent history", () => {
  const r = new Recorder(),
    d = initial(city),
    a = car(city);
  for (let i = 0; i <= 700; i++) {
    d.s = i;
    a.s = i + 4;
    r.capture(i * 0.05, d, [a], true, 0, "Clear", 12);
  }
  d.dents.push({ depth: 1 });
  a.s = 5000;
  const f = r.sample(11.975);
  assert.ok(r.length === 241 && Math.abs(r.duration - 12) < 0.001);
  assert.ok(Math.abs(f.driver.s - 699.5) < 0.001);
  assert.ok(Math.abs(f.traffic[0].s - 703.5) < 0.001);
  assert.equal(f.driver.dents.length, 0);
  r.reset();
  assert.equal(r.sample(0), null);
});
import { decodePose } from "../src/convoy.ts";
test("peer messages reject malformed, oversized or unknown poses", () => {
  const a = {
    route: 3,
    seed: 13,
    car: 0,
    x: -3,
    s: 0,
    yaw: 0,
    v: 0,
    grade: 0,
    bank: 0,
    brake: false,
    lights: true,
    color: "#aabbcc",
  };
  assert.deepEqual(decodePose(JSON.stringify(a)), a);
  for (const bad of [
    { car: 15 },
    { route: 14 },
    { seed: -7 },
    { yaw: Infinity },
    { color: "<b>" },
    { x: "0" },
    { bank: 15 },
  ]) {
    assert.equal(decodePose(JSON.stringify({ ...a, ...bad })), null);
  }
  assert.equal(decodePose("x".repeat(500)), null);
});
test("abort the pass if another car fills the gap during the warning blink", () => {
  const a = car(hwy),
    b = car(hwy, 30, -6.16, 10);
  decide(a, [a, b], p, hwy, defaults, 2);
  assert.ok(a.indicator);
  decide(a, [a, b, car(hwy, -5, -2.16, 24)], p, hwy, defaults, 2.1);
  assert.equal(a.indicator, 0);
  assert.equal(a.lane, a.targetLane);
});
