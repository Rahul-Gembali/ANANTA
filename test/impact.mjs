import { test } from "node:test";
import { railClearance } from "../src/rail.ts";
import assert from "node:assert/strict";
import * as T from "three/webgpu";
import { initial, drive, Road, defaults, impact } from "../src/drive.ts";
import { playerHulls, trafficHulls, resolve } from "../src/contact.ts";
import { panels, deform } from "../src/damage.ts";

const city = new Road(3);
const at = (x, s, v) => ({ ...initial(city), x, s, v });
const noInput = { turn: 0, gas: 0, brake: 0, hand: false };
test("a rear hit dents the boot only and reversing the offset reverses spin", () => {
  for (const side of [-1, 1]) {
    const p = at(0, 0, 4),
      other = at(0.76 * side, -4.31, 24),
      contact = {};
    resolve(p, playerHulls[4], other, trafficHulls[0], city, contact);
    assert.equal(contact.z, 1);
    assert.ok(contact.x * side > 0 && p.spin * side < 0);
    impact(p, contact.deltaV, true, contact.x, contact.z);
    const front = new T.Vector3(0.4, 0.6, -2.34),
      back = new T.Vector3(0.4 * side, 0.6, 2.34);
    deform(front, p.dents, 2.36);
    deform(back, p.dents, 2.36);
    assert.equal(front.z, -2.34);
    assert.ok(back.z < 2.33 && back.z > 2.09);
  }
});
test("damage on another face can register immediately and gentle contact leaves no dent", () => {
  const p = at(0, 0, 0);
  impact(p, 0.5, true, 0, 1);
  assert.equal(p.dents.length, 0);
  impact(p, 16, true, 0, -1);
  impact(p, 12, true, 1, 0.05);
  assert.equal(p.dents.length, 2);
  const v = new T.Vector3(1, 0.55, 0);
  deform(v, p.dents, 2.2);
  assert.ok(v.x < 1 && v.z === 0);
});
test("repeated severe impacts stay bounded and a repair restores source geometry and normals", () => {
  const p = at(0, 0, 0);
  for (let i = 0; i < 50; i++) {
    p.cool = 0;
    impact(p, 60, true, Math.sin(i) * 0.88, 1);
  }
  const g = new T.BoxGeometry(1.9, 0.6, 0.15, 24, 2, 1);
  g.userData.keep = true;
  const vertices = g.attributes.position.array.slice(),
    normals = g.attributes.normal.array.slice();
  const root = new T.Group(),
    m = new T.Mesh(g);
  m.position.set(0, 0.55, 2.15);
  root.add(m);
  const apply = panels(root, 2.22);
  apply(p.dents);
  assert.notEqual(m.geometry, g);
  assert.deepEqual(g.attributes.position.array, vertices);
  const crushed = m.geometry.attributes.position;
  assert.notDeepEqual(crushed.array, vertices);
  for (let i = 0; i < crushed.count; i++)
    assert.ok(Math.abs(crushed.getZ(i) - vertices[3 * i + 2]) <= 0.236);
  apply([]);
  assert.deepEqual(crushed.array, vertices);
  assert.deepEqual(m.geometry.attributes.normal.array, normals);
});
test("a shallow guardrail scrape preserves forward speed and avoids false frontal damage", () => {
  const road = new Road(0);
  // Use a straight rail to isolate a shallow side scrape from corner geometry.
  road.x = () => 0;
  const p = initial(road);
  p.x = railClearance - playerHulls[0].halfWidth - 0.001;
  p.v = 34;
  p.side = 1;
  drive(p, road, defaults, noInput, 0.01);
  assert.ok(p.v > 33 && p.damage === 0 && p.s > 0 && p.side < 1);
  assert.ok(p.x + playerHulls[0].halfWidth <= railClearance + 0.003);
});
test("a square city wall strike rebounds without a pitch flip", () => {
  const p = at(40, 8.88, 32);
  drive(p, city, defaults, noInput, 0.01);
  assert.ok(p.v < 0 && p.v > -5 && Math.abs(p.tilt) < 0.1);
  assert.equal(p.dents[0].sign, -1);
});
test("a centred front impact pitches the nose down, conserves momentum and leaves the rear intact", () => {
  const p = at(0, 0, 25),
    other = at(0, 4.31, 3),
    contact = {};
  const a = playerHulls[0],
    b = trafficHulls[0];
  const momentum = p.v * a.mass + other.v * b.mass;
  resolve(p, a, other, b, city, contact);
  impact(p, contact.deltaV, true, contact.x, contact.z);
  assert.ok(Math.abs(momentum - (p.v * a.mass + other.v * b.mass)) < 1e-6);
  assert.ok(p.tilt < 0 && p.spin === 0 && p.dents[0].sign === -1);
  const front = new T.Vector3(0, 0.65, -a.halfLength),
    rear = new T.Vector3(0, 0.65, a.halfLength);
  deform(front, p.dents, a.halfLength);
  deform(rear, p.dents, a.halfLength);
  assert.equal(rear.z, a.halfLength);
  assert.ok(front.z > -a.halfLength + 0.04);
});
