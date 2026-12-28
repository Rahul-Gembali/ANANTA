import assert from "node:assert/strict";
import test from "node:test";
import { Road } from "../src/drive.ts";
import { cityPlant, plantRadius, setback } from "../src/planting.ts";
import { avenues, avenuePath, waypoint } from "../src/districts.ts";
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
