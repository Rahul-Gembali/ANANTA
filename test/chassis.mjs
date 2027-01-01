import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  Road,
  defaults,
  drive,
  random,
  impact,
} from "../src/drive.ts";
import { resolve, playerHulls, trafficHulls } from "../src/contact.ts";
import { contacts, subdivisions } from "../src/contacts.ts";
import { confine } from "../src/edges.ts";
const city = new Road(3);
const neutral = { turn: 0, gas: 0, brake: 0, hand: false };
function run(p, n, input, settings = {}, road = city) {
  const o = { ...defaults, ...settings },
    control = { ...neutral, ...input };
  for (let i = 0; i < n; i++) drive(p, road, o, control, 0.01);
  return p;
}
function at(v) {
  return { ...initial(city), v };
}
const energy = (a, h) =>
  (h.mass *
    (a.v ** 2 +
      a.side ** 2 +
      ((h.halfWidth ** 2 + h.halfLength ** 2) *
        (a.spin + (a.yawRate || 0)) ** 2) /
        3)) /
  2;

test("front dive, rear squat, outside wheel load, and independent tyre budgets", () => {
  for (let car = 0; car < 5; car++) {
    const launch = run(at(0), 45, { gas: 1 }, { car });
    const stop = run(at(24), 45, { brake: 1 }, { car });
    const turn = run(at(22), 50, { turn: 0.36 }, { car });
    assert.ok(launch.tilt > 0 && stop.tilt < 0 && turn.roll > 0);
    const [lf, rf, lr, rr] = turn.corners;
    assert.ok(lf.load + lr.load > rf.load + rr.load);
    assert.ok(rf.steer > lf.steer && lf.steer > 0 && lr.steer === 0);
    assert.ok(lr.spin > rr.spin);
    assert.ok(stop.corners[0].compression > launch.corners[0].compression);
    for (const p of [launch, stop, turn]) {
      assert.ok(
        Math.abs(p.corners.reduce((sum, w) => sum + w.load, 0) - 1) < 1e-8,
      );
      for (const w of p.corners) {
        assert.ok(w.load > 0 && Math.abs(w.height) <= 0.11);
        assert.ok(Math.hypot(w.longitudinal, w.lateral) <= w.grip + 1e-8);
      }
    }
  }
});
test("a crest unloads all four tyres and a depression increases available grip", () => {
  const sample = (k) => {
    const road = new Road(1);
    road.y = (s) => k * s * s;
    road.x = () => 0;
    const p = initial(road);
    p.v = 29;
    return run(p, 19, {}, {}, road).corners.reduce((n, w) => n + w.load, 0);
  };
  assert.ok(sample(-0.001) < 0.9 && sample(0.001) > 1.1);
});
test("an offset impact compresses the struck strut first", () => {
  const p = at(0);
  impact(p, 22, true, -0.9, -1);
  assert.ok(p.corners[0].velocity < p.corners[1].velocity);
  run(p, 200, {});
  assert.ok(
    p.corners.every(
      (w) => Math.abs(w.velocity) + Math.abs(w.compression) < 1e-5,
    ),
  );
});
test("ABS limits lock and traction control reduces wheelspin in a storm", () => {
  const opts = { weather: "Storm", physics: "Semi-realistic", car: 4 };
  const abs = run(at(25), 50, { brake: 1 }, opts);
  const locked = run(at(25), 50, { brake: 1 }, { ...opts, abs: false });
  assert.ok(abs.v < locked.v && abs.brakeLock < 0.12 && locked.brakeLock > 0.8);
  const tc = run(at(0), 50, { gas: 1 }, opts);
  const spin = run(at(0), 50, { gas: 1 }, { ...opts, tractionControl: false });
  assert.ok(tc.v > spin.v && tc.tyreSlip < 0.14 && spin.tyreSlip > 0.7);
});
test("brake stops before reverse, even with both pedals pressed", () => {
  const p = run(at(5), 55, { brake: 1 });
  assert.equal(p.v, 0);
  run(p, 60, { brake: 1, gas: 1 });
  assert.equal(p.v, 0);
  run(p, 60, { brake: 1 });
  assert.ok(p.v < 0);
});
test("bend speed control yields to manual steering and can be disabled independently", () => {
  const r = new Road(6);
  const sample = (o, input) => {
    const p = initial(r);
    p.v = 76;
    return run(p, 1, input, { assist: 60, bendAssist: true, ...o }, r);
  };
  assert.ok(sample({}, { gas: 1 }).bendBrake > 0);
  assert.equal(sample({ bendAssist: false }, { gas: 1 }).bendBrake, 0);
  assert.equal(sample({ assist: 0 }, { gas: 1 }).bendBrake, 0);
  assert.equal(sample({}, { turn: 0.42, gas: 1 }).bendBrake, 0);
});
test("optional assistance completes the five-minute solo Grand Tour in both modes without a hit", () => {
  for (const physics of ["Arcade", "Semi-realistic"]) {
    const r = new Road(6),
      p = run(initial(r), 30000, { gas: 1 }, { physics, assist: 60, bendAssist: true }, r);
    assert.ok(p.s > 11000 && p.hit === null && p.damage === 0);
  }
});
test("a bumper meets the curb before the driver's centre reaches the sidewalk", () => {
  const p = { ...at(28), x: 44, s: 7.72 };
  run(p, 1, {});
  assert.ok(p.s + playerHulls[0].halfLength <= 10.01);
  assert.ok(p.v < 0 && p.hit.z === -1 && Math.abs(p.spin) < 0.01);
});
test("a diagonal merge at a narrow corner settles without leaving the road", () => {
  const p = { ...at(0), x: 233.44196, s: 247.46246, yaw: -0.226897 };
  confine(p, city, playerHulls[2], false);
  assert.ok(city.inside(p.x, p.s));
});
const traffic = (s, v) => ({
  ...initial(city, s),
  id: 0,
  brake: 0,
  ghost: false,
  reaction: 0,
  v,
});
test("a high closing speed gets finer contact steps while a distant pair stays cheap", () => {
  const p = at(96),
    q = traffic(7, 36);
  q.yaw = Math.PI;
  const n = subdivisions(p, [q], true);
  assert.ok(n >= 4);
  assert.equal(subdivisions(p, [q], false), 1);
  assert.equal(subdivisions(p, [traffic(50, 48)], true), 1);
  for (let i = 0; i < 3 * n; i++) {
    p.s += (p.v * 0.01) / n;
    q.s -= (q.v * 0.01) / n;
    contacts(p, [q], city, defaults);
  }
  assert.ok(p.hit?.z === -1 && p.s < q.s && p.dents.length === 1);
});
test("a six-car compression chain settles, preserves momentum and emits one dent", () => {
  const p = at(35),
    fleet = Array.from({ length: 6 }, (_, i) => traffic(4 + i * 4.2, 0));
  const momentum = p.v * playerHulls[0].mass;
  contacts(p, fleet, city, defaults);
  assert.ok(fleet.at(-1).v > 0 && p.dents.length === 1);
  let end = p.v * playerHulls[0].mass;
  for (let i = 0; i < fleet.length; i++) {
    const a = i ? fleet[i - 1] : p,
      h = i ? trafficHulls[0] : playerHulls[0];
    assert.ok(
      fleet[i].s - a.s >= h.halfLength + trafficHulls[0].halfLength - 0.01,
    );
    end += fleet[i].v * trafficHulls[0].mass;
  }
  assert.ok(Math.abs(momentum - end) < 1e-6);
});
test("enabling collisions inside a ghost car waits until it separates", () => {
  const p = at(10),
    q = traffic(1, 0);
  contacts(p, [q], city, { ...defaults, collisions: false });
  contacts(p, [q], city, defaults);
  assert.ok(q.ghost && p.v === 10 && !p.hit);
  q.s = 12;
  contacts(p, [q], city, defaults);
  assert.ok(!q.ghost);
  q.s = 4;
  contacts(p, [q], city, defaults);
  assert.ok(p.hit && p.v < 10);
});
test("seeded oblique impacts never generate combined kinetic energy", () => {
  const rng = random(73);
  const make = () => ({
    x: rng() * 5 - 2.5,
    s: rng() * 5 - 2.5,
    v: rng() * 99,
    side: rng() * 20 - 10,
    yaw: rng() * Math.PI * 2,
    spin: rng() * 3 - 1.5,
  });
  let hits = 0;
  for (let i = 0; i < 10000; i++) {
    const a = make(),
      b = make(),
      ha = playerHulls[i % 5],
      hb = trafficHulls[i % 7];
    const initialEnergy = energy(a, ha) + energy(b, hb);
    if (resolve(a, ha, b, hb) > 0) hits++;
    assert.ok(energy(a, ha) + energy(b, hb) <= initialEnergy + 0.00001);
  }
  assert.ok(hits > 2000);
});
