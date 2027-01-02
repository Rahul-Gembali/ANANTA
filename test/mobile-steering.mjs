import test from "node:test";
import assert from "node:assert/strict";
import { TouchWheel, TiltSteering, screenTilt, normalizeSteering } from "../src/mobileSteering.ts";
import { defaults } from "../src/drive.ts";

test("manual driving remains default and three steering controls are valid", () => {
  assert.equal(defaults.assist, 0);
  assert.equal(defaults.bendAssist, false);
  assert.equal(defaults.steer, "Buttons");
  for (const m of ["Buttons", "Wheel", "Tilt"]) assert.equal(normalizeSteering(m), m);
  assert.equal(normalizeSteering("unknown"), "Buttons");
});
test("wheel rotation steers clockwise, respects multi-touch ownership and returns to center", () => {
  const w = new TouchWheel();
  assert.equal(w.begin(1, 0, -100, 0, 0, 100), true);
  assert.equal(w.begin(2, 100, 0, 0, 0, 100), false);
  w.move(2, -100, 0);
  assert.equal(w.angle, 0);
  w.move(1, 100, 0);
  assert.equal(w.angle, 90);
  assert.equal(w.step(.01), .5);
  w.move(1, 0, 100);
  assert.equal(w.angle, 180);
  w.end(2);
  assert.equal(w.pointer, 1);
  w.end(1);
  assert.equal(w.pointer, null);
  assert.ok(w.step(.05) < 1);
  for (let i=0; i<100; i++) w.step(.016);
  assert.equal(w.angle, 0);
});
test("wheel hub drag is proportional and left turn crosses angular wrap without jumping", () => {
  const w = new TouchWheel();
  w.begin(1, 0, 0, 0, 0, 100);
  w.move(1, -50, 0);
  assert.equal(w.angle, -90);
  w.reset();
  w.begin(2, -100, 1, 0, 0, 100);
  w.move(2, -100, -1);
  assert.ok(w.angle > 0 && w.angle < 2);
  w.reset();
  assert.equal(w.step(.1), 0);
});
test("rim passes across the pivot and steering lock safely, with no angular jump", () => {
  const w = new TouchWheel();
  w.begin(1, 0, -100, 0, 0, 100);
  w.move(1, 100, 0);
  w.move(1, 0, 100);
  w.move(1, -100, 0);
  assert.equal(w.angle, TouchWheel.limit);
  w.move(1, 0, 100);
  assert.equal(w.angle, 90);
  w.move(1, 0, 0);
  w.move(1, 0, -100);
  assert.equal(w.angle, 90);
  w.move(1, 100, 0);
  assert.equal(w.angle, TouchWheel.limit);
});
test("self-aligning spring is stable, speed-sensitive, and cancels on regrip", () => {
  function released() {
    const w = new TouchWheel();
    w.begin(1, 0, 0, 0, 0, 100);
    w.move(1, 100, 0);
    w.end(1);
    return w;
  }
  const slow = released(), fast = released(), split = released();
  slow.step(.25, 0);
  fast.step(.25, 30);
  for (let i=0; i<25; i++) split.step(.01, 0);
  assert.ok(fast.angle < slow.angle && fast.angle > 0);
  assert.ok(Math.abs(slow.angle - split.angle) < .00001);
  const before = slow.angle;
  slow.begin(2, 0, -100, 0, 0, 100);
  slow.step(.5, 30);
  assert.equal(slow.angle, before);
  slow.end(2);
  let prev = slow.angle;
  for (let i=0; i<150; i++) {
    slow.step(.016, 20);
    assert.ok(slow.angle <= prev && slow.angle >= 0);
    prev = slow.angle;
  }
  assert.equal(slow.angle, 0);
});
test("tilt mapping handles all four screen orientations and invalid events", () => {
  assert.equal(screenTilt(31, 12, 0), 12);
  assert.equal(screenTilt(31, 12, 90), 31);
  assert.equal(screenTilt(31, 12, 180), -12);
  assert.equal(screenTilt(31, 12, 270), -31);
  assert.equal(screenTilt(null, 10, 0), null);
});
test("tilt calibrates the held device, filters jitter, and recenters on screen rotation", () => {
  const tilt = new TiltSteering();
  assert.equal(tilt.ready, false);
  assert.equal(tilt.step(.1), 0);
  assert.equal(tilt.sample(50, 12, 0), true);
  assert.equal(tilt.step(.1), 0);
  tilt.sample(50, 14, 0);
  assert.equal(tilt.step(.1), 0);
  tilt.sample(50, 41, 0);
  for (let i=0; i<60; i++) tilt.step(.016);
  assert.ok(tilt.value > .98);
  tilt.center();
  assert.equal(tilt.step(.1), 0);
  tilt.sample(50, 10, 0);
  for (let i=0; i<60; i++) tilt.step(.016);
  assert.ok(tilt.value < -.98);
  assert.equal(tilt.sample(20, 41, 90), true);
  assert.equal(tilt.step(.1), 0);
  tilt.reset();
  assert.equal(tilt.ready, false);
  assert.equal(tilt.value, 0);
});
