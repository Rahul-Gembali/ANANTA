import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve, hull } from "../src/contact.ts";
import { initial, Road } from "../src/drive.ts";
const h = hull(2, 4.4, 1500);
const body = (x, s, v, yaw = 0) => ({ ...initial(new Road(3)), x, s, v, yaw });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
test("same-speed bump separates without a lateral jump, reversal or damage", () => {
  const a = body(0, 0, 8),
    b = body(0, 3.8, 8);
  assert.equal(resolve(a, h, b, h), 0);
  near(a.v, 8);
  near(b.v, 8);
  near(a.x, 0);
  near(a.side, 0);
  assert.ok(b.s - a.s >= 4.4);
});
test("rear end impulse conserves linear momentum and transfers speed to a heavier car", () => {
  const a = body(0, 0, 22),
    b = body(0, 4.35, 12),
    heavy = hull(2, 4.4, 2100);
  near(resolve(a, h, b, heavy), 10);
  assert.ok(a.v > 0 && a.v < b.v && b.v > 12);
  near(a.v * h.mass + b.v * heavy.mass, 22 * h.mass + 12 * heavy.mass);
});
test("oncoming cars rebound, separating cars get no extra impulse during cooldown", () => {
  const a = body(0, 0, 20),
    b = body(0, 4, 20, Math.PI);
  a.cool = 0.4;
  near(resolve(a, h, b, h), 40);
  assert.ok(a.v < 0 && b.v < 0 && Math.abs(a.v) < 5);
  const end = a.v;
  b.s = a.s + 4;
  near(resolve(a, h, b, h), 0);
  near(a.v, end);
  assert.ok(b.s - a.s >= 4.4);
});
test("crossing traffic deflects a stationary car in the direction of impact", () => {
  const a = body(0, 0, 0),
    b = body(-3, 0, 18, Math.PI / 2);
  near(resolve(a, h, b, h), 18);
  assert.ok(a.side > 8);
  near(a.v, 0);
  near(a.s, 0);
});
test("oblique side contact preserves most tangential speed, separated corners miss", () => {
  const a = body(0, 0, 25),
    b = body(1.95, 1, 5);
  a.side = 2;
  near(resolve(a, h, b, h), 2);
  assert.ok(a.v > 24 && a.side < 2);
  assert.equal(
    resolve(body(0, 0, 15), h, body(3.6, 3.6, 18, Math.PI / 4), h),
    0,
  );
});
