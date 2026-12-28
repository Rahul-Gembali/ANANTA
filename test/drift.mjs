import { test } from "node:test";
import assert from "node:assert/strict";
import { Road, drive, initial, defaults } from "../src/drive.ts";
const road = new Road(3);
function launch(v = 19) {
  return { ...initial(road, -15), x: 0, v };
}
function run(p, ticks, turn, brake = 0, gas = 0, hand = false, settings = {}) {
  const opts = { ...defaults, ...settings };
  for (let i = 0; i < ticks; i++)
    drive(p, road, opts, { turn, brake, gas, hand }, 0.01);
  return (Math.atan2(Math.abs(p.side), p.v) * 180) / Math.PI;
}
for (const physics of ["Arcade", "Semi-realistic"]) {
  test(
    physics +
      " — a brake tap and throttle hold a slide in either direction; countersteering catches it",
    () => {
      for (const dir of [-1, 1]) {
        const p = launch();
        run(p, 16, dir, 1, 0, false, { physics });
        const angle = run(p, 56, dir, 0, 1, false, { physics });
        assert.ok(
          p.drift > 0.75 &&
            angle > 13 &&
            angle < 40 &&
            dir * p.side < 0 &&
            p.damage === 0,
        );
        const caught = run(p, 28, -dir, 0, 1, false, { physics });
        assert.ok(caught < 8 && p.drift < 0.15 && p.v > 10);
      }
    },
  );
}
test("straight braking, ordinary steering, reverse and parking speeds do not trigger drift", () => {
  for (const [v, turn, brake] of [
    [20, 0, 1],
    [20, 1, 0],
    [-7, 1, 1],
    [6, 1, 1],
  ]) {
    const p = launch(v);
    run(p, 22, turn, brake);
    assert.equal(p.drift, 0);
  }
});
test("turning brake drift off keeps the handbrake and preserves straight braking", () => {
  const p = launch(),
    q = launch(),
    opts = { brakeDrift: false };
  run(p, 20, 1, 1, 0, false, opts);
  assert.equal(p.drift, 0);
  run(q, 20, 1, 0, 0, true, opts);
  assert.ok(q.drift > 0.8 && q.slip > p.slip);
});
test("a wet turn slides farther, and releasing all controls lets the tyres recover", () => {
  const dry = launch(),
    wet = launch();
  for (const [p, weather] of [
    [dry, "Clear"],
    [wet, "Rain"],
  ]) {
    run(p, 20, 1, 1, 0, false, { weather });
    run(p, 30, 1, 0, 1, false, { weather });
  }
  assert.ok(Math.abs(wet.side) > Math.abs(dry.side));
  run(dry, 145, 0);
  assert.ok(dry.drift === 0 && Math.abs(dry.side) < 0.1);
});
