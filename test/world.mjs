import assert from "node:assert/strict";
import test from "node:test";
import { snowStrength, Road, initial, defaults, drive } from "../src/drive.ts";
import { cityPlant, plantRadius, setback } from "../src/planting.ts";
import {
  avenues,
  avenuePath,
  waypoint,
  cityExitAt,
  cityRecovery,
  feeder,
  rotateRoad,
  streets,
  junction,
  ringRadius,
  edge,
  exitRadius,
} from "../src/districts.ts";
import { compact, indexCorners } from "../src/packing.ts";
import * as T from "three/webgpu";

test("full canopy, ferns and boulders stay outside the road including chunk seams", () => {
  for (const seed of [1, 23, 918, 99999]) {
    const road = new Road(6, seed);
    const x = (s) => road.x(s);
    for (let s = -250000; s <= 250000; s += 320) {
      for (const radius of [
        plantRadius(0, 12.4),
        plantRadius(1, 1.93),
        plantRadius(2, 12.4),
        15,
      ]) {
        for (const sign of [-1, 1]) {
          const px = x(s) + sign * setback(x, s, sign * 11, radius);
          for (
            let k = Math.floor((s - radius) / 4);
            k <= Math.ceil((s + radius) / 4);
            k++
          )
            assert.ok((px - x(k * 4)) * sign - radius >= 10.64999);
        }
      }
    }
  }
  for (const z of [5, 48, 107])
    for (const x of [6, 55, 106]) {
      const q = cityPlant(x, z, 12.4);
      for (const v of q)
        assert.ok(Math.min(v, 112 - v) - plantRadius(0, 12.4) > 10.64);
    }
});
test("curved avenues connect both intersections and stay legally drivable", () => {
  const city = new Road(3);
  for (const [key, kind] of avenues) {
    const [i, j] = key.split(",").map(Number);
    const path = avenuePath(kind);
    for (const [x, s] of path) assert.ok(city.inside(i * 112 + x, j * 112 + s));
  }
});
test("all seven stops regenerate with spacing and no consecutive repeats", () => {
  for (const seed of [0, 1, 23, 127]) {
    const stops = [];
    for (let j = -500; j < 500; j++) {
      const kind = waypoint(j, seed);
      assert.equal(kind, waypoint(j, seed));
      if (kind < 0) continue;
      if (stops.length) {
        assert.ok(80 * (j - stops.at(-1).j) >= 400);
        assert.notEqual(kind, stops.at(-1).kind);
      }
      stops.push({ kind, j });
    }
    assert.equal(new Set(stops.map((q) => q.kind)).size, 7);
  }
});
test("indexing preserves UV seams, hard normals and paint boundaries", () => {
  const g = new T.BufferGeometry();
  for (const [name, width, different] of [
    ["position", 3, -1],
    ["uv", 2, 2],
    ["normal", 3, 3],
    ["color", 3, 4],
  ]) {
    const data = new Float32Array(5 * width);
    if (different !== -1) data[different * width] = 0.000001;
    g.setAttribute(name, new T.BufferAttribute(data, width));
  }
  indexCorners(g);
  assert.deepEqual([...g.index.array], [0, 0, 1, 2, 3]);
  assert.equal(g.attributes.position.count, 4);
});
test("adjacent packed road tiles decode to exactly the same edge on both sides of zero", () => {
  function tile(p, q) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([...p, ...q], 3));
    for (const a of ["normal", "color"])
      g.setAttribute(a, new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0], 3));
    const mesh = new T.Mesh(g);
    compact(mesh, true);
    assert.ok(
      g.attributes.normal.array instanceof Int8Array &&
        g.attributes.color.array instanceof Uint8Array &&
        g.attributes.position.array instanceof Int16Array,
    );
    return [0, 1].map((i) =>
      new T.Vector3()
        .fromBufferAttribute(g.attributes.position, i)
        .multiply(mesh.scale)
        .add(mesh.position),
    );
  }
  const road = new Road(6);
  for (const s of [-1234560, -80, 0, 80, 1234560]) {
    const a = tile(
      [road.x(s - 80), road.y(s - 80), 0],
      [road.x(s), road.y(s), -80],
    )[1];
    const b = tile(
      [road.x(s), road.y(s), 0],
      [road.x(s + 80), road.y(s + 80), -80],
    )[0];
    b.z -= 80;
    assert.deepEqual(a, b);
    assert.ok(Math.abs(a.y - road.y(s)) < 0.001);
  }
});

test("Sun Temple plaza clears the boulevard and curved approach", () => {
  const city = new Road(3);
  for (let x = 10.5; x <= 30.5; x += 0.5)
    for (let s = 38.5; s <= 69.5; s += 0.5) assert.ok(!city.inside(x, s));
  for (const [x, s] of avenuePath(avenues.get("0,0"))) {
    const dx = Math.max(0, Math.abs(x - 20.5) - 10);
    const ds = Math.max(0, Math.abs(s - 54) - 15.5);
    assert.ok(Math.hypot(dx, ds) > 9.5);
  }
});

test("all 28 feeders connect to a continuous belt, including the corners", () => {
  const city = new Road(3);
  for (let side = 0; side < 4; side++)
    for (const u of streets) {
      for (let v = edge; v <= junction(u); v += 0.5) {
        const [x, s] = rotateRoad(feeder(u, v, side), v, side);
        assert.ok(city.inside(x, s), [x, s].join());
        const reset = cityRecovery(x, s, 0);
        assert.ok(city.inside(reset.x, reset.s));
        assert.equal(cityExitAt(x, s, 5), -1);
      }
    }
  for (let k = 0; k < 7200; k++) {
    const a = (k * Math.PI) / 3600;
    for (const radius of [ringRadius - 9, ringRadius, ringRadius + 9]) {
      const x = radius * Math.sin(a),
        s = radius * Math.cos(a);
      assert.ok(city.inside(x, s));
      const reset = cityRecovery(x, s, a + Math.PI / 2);
      assert.ok(Math.abs(Math.hypot(reset.x, reset.s) - ringRadius) < 1e-6);
      assert.ok(Math.abs(Math.cos(reset.yaw - a)) < 1e-6);
    }
  }
  assert.ok(!city.inside(448, 22));
});
test("north remembers the highway, other ramps serve Ghats, Grand Tour and coast", () => {
  const city = new Road(3);
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    const [x, s] = rotateRoad(-2, exitRadius - 0.04, side);
    const p = { ...initial(city, s), x, yaw, v: 23 };
    assert.equal(cityExitAt(x, s, 5), -1);
    drive(p, city, defaults, { turn: 0, gas: 1, brake: 0, hand: false }, 0.01);
    assert.equal(cityExitAt(p.x, p.s, 5), [5, 1, 6, 0][side]);
  }
});
test("ring assist rounds full laps in either direction without a barrier hit", () => {
  const city = new Road(3);
  for (const dir of [-1, 1]) {
    const p = {
      ...initial(city, ringRadius),
      x: 0,
      yaw: (dir * Math.PI) / 2,
      v: 23,
    };
    for (let k = 0; k < 15000; k++) {
      p.v = 23;
      drive(
        p,
        city,
        { ...defaults, assist: 60, bendAssist: true },
        { turn: 0, gas: 0, brake: 0, hand: false },
        0.01,
      );
      assert.ok(Math.abs(Math.hypot(p.x, p.s) - ringRadius) < 3);
    }
    assert.ok(p.damage === 0 && p.dist > 2 * Math.PI * ringRadius);
  }
});

test("automatic snowfall stays in the pass and blends at both Grand Tour borders", () => {
  assert.equal(snowStrength(0, 5, 23), 1);
  assert.equal(snowStrength(0, 3, 23), 0);
  for (const [s, x] of [
    [4400, 0],
    [4560, 0.5],
    [5000, 1],
    [5760, 0.5],
    [5960, 0],
  ])
    assert.ok(Math.abs(snowStrength(s, 6, 23) - x) < 0.00001);
  for (const seed of [23, 108])
    for (let s = -23000; s < 23000; s += 1)
      assert.ok(
        Math.abs(snowStrength(s, 6, seed) - snowStrength(s - 1, 6, seed)) <
          0.008,
      );
});
