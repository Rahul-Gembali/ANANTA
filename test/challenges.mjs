import test from "node:test";
import assert from "node:assert/strict";
import {
  course,
  Challenge,
  dayIST,
  medal,
  recordKey,
  improvement,
  kinds,
} from "../src/challenges.ts";
import { initial, Road, defaults, drive, clamp } from "../src/drive.ts";

function fixture(id, day = "2026-12-31") {
  const plan = course(id, 23, day),
    run = new Challenge(plan);
  const road = new Road(run.stage.route, plan.seed),
    p = initial(road);
  const tick = () => run.tick(p, road, 0.01);
  return { run, plan, road, p, tick };
}
function pass(run, road, p, hit = true) {
  const g = run.gate;
  p.v = 30;
  for (const delta of [-0.12, 0.18]) {
    p.s = g.s + delta;
    p.x = road.x(p.s) + (hit ? g.lane : g.lane > 0 ? -5 : 5);
    const result = run.tick(p, road, 0.01);
    if (result) return result;
  }
}

test("daily routes rotate at midnight in India, keep their seed during retry and have separate records", () => {
  const date = Date.parse("2026-12-31T18:29:59Z");
  assert.equal(dayIST(date), "2026-12-31");
  assert.equal(dayIST(date + 1000), "2027-01-01");
  const a = course("daily", 22, dayIST(date)),
    b = course("daily", 77, dayIST(date));
  assert.deepEqual(a, b);
  assert.notEqual(
    recordKey(a),
    recordKey(course("daily", 22, dayIST(date + 1000))),
  );
  const { run, road, p } = fixture("daily");
  for (let i = 0; i < 8; i++) pass(run, road, p, i !== 4);
  assert.equal(run.penalty, 5);
  assert.equal(run.hits, 7);
  assert.ok(run.finished);
});
test("all medals and personal bests use the correct direction including ties and zero scores", () => {
  for (const id of kinds) {
    const c = course(id, 23);
    assert.deepEqual(
      c.targets.map((x) => medal(c, x)),
      [1, 2, 3],
    );
    assert.equal(improvement(c, 10, 10), false);
    assert.equal(improvement(c, 0, null), true);
    assert.equal(improvement(c, 5, 20), c.timed);
  }
});
test("India Rally requires the central boulevard, advances through all three regions and records penalties once", () => {
  const { run, road, p, tick } = fixture("rally");
  for (let i = 0; i < 120; i++) tick();
  assert.equal(run.elapsed, 0);
  p.s = 90;
  p.x = -112;
  p.v = 8;
  tick();
  p.s = 95;
  tick();
  assert.equal(run.index, 0);
  assert.ok(run.offRoute);
  Object.assign(p, initial(road, 40));
  run.recover(p);
  p.hit = { force: 7 };
  for (let i = 0; i < 30; i++) tick();
  assert.equal(run.penalty, 6);
  for (const route of [3, 0, 5]) {
    const current = new Road(route);
    assert.equal(run.stage.route, route);
    for (let i = 0; i < 3; i++)
      assert.equal(
        pass(run, current, p, i !== 1),
        i !== 2 ? undefined : route === 5 ? "finish" : "stage",
      );
  }
  assert.equal(run.penalty, 15);
  assert.equal(run.hits, 6);
  assert.equal(run.splits.length, 3);
  const before = run.score;
  tick();
  assert.equal(run.score, before);
});
test("slalom requires forward crossings and interpolates the car position at the actual line", () => {
  const { run, road, p, tick } = fixture("weave");
  const g = run.gate;
  p.v = 14;
  p.s = g.s - 0.5;
  p.x = road.x(g.s) - 8;
  tick();
  p.s += 1;
  p.x += 8;
  tick();
  assert.equal(run.points, 100);
  p.s -= 1;
  tick();
  p.s += 1;
  tick();
  assert.equal(run.points, 100);
  pass(run, road, p);
  assert.equal(run.points, 225);
  pass(run, road, p, false);
  assert.equal(run.streak, 0);
  pass(run, road, p);
  assert.equal(run.points, 325);
  run.fault();
  assert.equal(run.streak, 0);
  while (!run.finished) pass(run, road, p);
  assert.equal(run.longest, 5);
  assert.equal(run.hits, 8);
});
test("no slalom points for passing every gate on the wrong side", () => {
  const { run, road, p } = fixture("weave");
  for (let i = 0; i < 9; i++) pass(run, road, p, false);
  assert.ok(run.finished);
  assert.equal(run.score, 0);
});
test("Chai Express needs a continuous stop in each box and allows an overshoot and return", () => {
  const { run, road, p, tick } = fixture("tea");
  p.v = 10;
  tick();
  for (let i = 0; i < 3; i++) {
    const s = run.gate.s;
    p.s = s + 12;
    p.v = 0;
    p.x = road.x(p.s);
    for (let k = 0; k < 51; k++) tick();
    p.s = s;
    p.x = road.x(p.s) + 8;
    for (let k = 0; k < 51; k++) tick();
    p.x = road.x(p.s);
    for (let k = 0; k < 39; k++) tick();
    p.v = 4;
    tick();
    p.v = 0;
    for (let k = 0; k < 49; k++) tick();
    assert.equal(run.index, i);
    tick();
    assert.equal(run.index, i + 1);
  }
  assert.ok(run.finished);
  assert.equal(run.hits, 3);
});
test("drift banks, links and breaks chains and ends at 60 seconds without scoring stationary spins", () => {
  const { run, p, tick } = fixture("drift");
  p.v = 15;
  p.side = 5;
  p.drift = 0.96;
  for (let k = 0; k < 50; k++) tick();
  assert.equal(run.chain, 0);
  const slide = () => {
    p.drift = 0.9;
    for (let k = 0; k < 50; k++) {
      p.s += 0.14;
      tick();
    }
  };
  const coast = (n) => {
    p.drift = 0;
    for (let k = 0; k < n; k++) tick();
  };
  for (let k = 0; k < 5; k++) {
    slide();
    coast(35);
  }
  assert.equal(run.combo, 4);
  assert.equal(run.points, 0);
  coast(205);
  assert.ok(run.points > 0);
  const bank = run.points;
  slide();
  p.hit = { force: 20 };
  tick();
  assert.equal(run.chain, 0);
  assert.equal(run.points, bank);
  p.s = 0;
  slide();
  assert.equal(run.chain, 0);
  run.elapsed = 59.5;
  p.s = 100;
  slide();
  assert.ok(run.finished);
  assert.equal(run.elapsed, 60);
  assert.ok(run.score > bank);
});
test("optional assist can finish the rally, but holding the accelerator alone misses gold", () => {
  const { run, plan } = fixture("rally");
  let road = new Road(3),
    p = initial(road);
  for (let i = 0; i < 10000 && !run.finished; i++) {
    drive(p, road, { ...defaults, assist: 60, bendAssist: true }, { gas: 1, turn: 0, hand: false, brake: 0 }, 0.01);
    if (run.tick(p, road, 0.01) === "stage") {
      road = new Road(run.stage.route);
      p = { ...initial(road), v: Math.min(26, p.v) };
    }
  }
  assert.ok(run.finished);
  assert.equal(medal(plan, run.score), 2);
});
test("a clean racing line reaches gold on all three gate courses with the stock car", () => {
  for (const [id, limit] of [
    ["rally", 44],
    ["weave", 24],
    ["daily", 36],
  ]) {
    const { run, plan } = fixture(id);
    let road = new Road(run.stage.route, plan.seed),
      p = initial(road);
    for (let i = 0; i < 10000 && !run.finished; i++) {
      // Aim about one second ahead. Only use the public driver inputs.
      const ahead = Math.max(8, p.v) * 1.03;
      const lane = clamp(run.gate.lane, -2.4, 2.4);
      const angle = Math.atan((road.x(p.s + ahead) + lane - p.x) / ahead);
      const turn = clamp((angle - p.yaw - p.yawRate * 0.24) * 5, -1, 1);
      drive(
        p,
        road,
        defaults,
        {
          turn,
          gas: +(p.v < limit),
          brake: p.v > limit + 1 ? 0.45 : 0,
          hand: false,
        },
        0.01,
      );
      if (run.tick(p, road, 0.01) === "stage") {
        road = new Road(run.stage.route, plan.seed);
        p = { ...initial(road), v: Math.min(26, p.v) };
      }
    }
    assert.ok(run.finished, id);
    assert.equal(run.faults, 0, id);
    assert.equal(run.hits, id === "daily" ? 8 : 9, id);
    assert.equal(medal(plan, run.score), 3, id);
  }
});
test("short handbrake turns with real car physics earn drift points", () => {
  const { run, plan, p, road, tick } = fixture("drift");
  let side = 1;
  for (let i = 0; i < 6100 && !run.finished; i++) {
    if (i % 290 === 0) side = p.x < road.x(p.s) ? 1 : -1;
    drive(
      p,
      road,
      defaults,
      { turn: i % 290 < 34 ? side : 0, gas: 1, brake: 0, hand: i % 290 < 20 },
      0.01,
    );
    tick();
  }
  assert.ok(run.finished);
  assert.ok(medal(plan, run.score) >= 1);
});
