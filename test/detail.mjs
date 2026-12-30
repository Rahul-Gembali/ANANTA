import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three/webgpu";
import { wells } from "../src/arches.ts";
import { chassis } from "../src/chassis.ts";
import { crossing, seaLink } from "../src/sealink.ts";
import { waypoint } from "../src/districts.ts";
import { Road, biome } from "../src/drive.ts";

test("sports body cutouts clear all four hubs and preserve panels and UVs", () => {
  for (const id of [3, 4]) {
    // Two wide side panels force cutting even when a triangle has no corner in a well.
    const source = new T.BoxGeometry(2, 1.25, 5).translate(0, 0.625, 0);
    const model = wells(source, id);
    const body = new T.Mesh(
      model,
      new T.MeshBasicMaterial({ side: T.DoubleSide }),
    );
    const { front, rear, radius } = chassis[id];
    const ray = new T.Raycaster();
    for (const side of [-1, 1]) {
      function at(y, z) {
        ray.set(new T.Vector3(side * 1.5, y, z), new T.Vector3(-side, 0, 0));
        return ray.intersectObject(body, false).filter((h) => h.distance < 0.8);
      }
      for (const z of [-front, rear]) {
        for (const y of [0.05, radius, radius * 1.9])
          assert.equal(at(y, z).length, 0);
        assert.ok(at(radius * 2 + 0.1, z).length > 0);
      }
      assert.ok(at(0.1, 0).length > 0);
    }
    assert.ok(model.index);
    for (const attr of Object.values(model.attributes))
      assert.ok(attr.array.every(Number.isFinite));
    assert.ok(model.attributes.uv.array.every((x) => x >= 0 && x <= 1));
  }
});

test("coastal crossings clear the road and keep stops, signs and transition zones free", () => {
  for (const seed of [1, 23, 999, 98765]) {
    const road = new Road(0, seed),
      grand = new Road(6, seed);
    for (let band = -25; band <= 25; band++) {
      const cells = Array.from({ length: 15 }, (_, i) => band * 15 + i);
      const spans = cells.filter((j) => crossing(road, j));
      assert.equal(spans.length, 1);
      const j = spans[0];
      assert.notEqual(Math.abs(j) % 7, 1);
      assert.equal(waypoint(j, seed), -1);
      assert.equal(crossing(grand, j), biome(j * 80, 6, seed) === 0);
      const start = j * 80;
      const X = (q) => road.x(q),
        Y = (q) => road.y(q);
      const check = (x, y, z, halfWidth) => {
        const s = start - z;
        if (y - Y(s) < 4.6)
          assert.ok(
            Math.abs(x - X(s)) - halfWidth > 9.93,
            [seed, j, x - X(s), y - Y(s), z].join(),
          );
      };
      const batch = {
        quad() {},
        box(x, y, z, w, h, d) {
          for (const corner of [-1, 1])
            check(x, y - h / 2, z + (corner * d) / 2, w / 2);
        },
        geo(_, x, y, z, r, h, d, c, a, lean) {
          for (let i = 0; i <= 40; i++) {
            const k = i / 40 - 0.5;
            check(
              x + Math.cos(a) * lean * k,
              y + k * h,
              z + Math.sin(a) * lean * k,
              r,
            );
          }
        },
      };
      seaLink(batch, batch, batch, X, Y, start, null);
    }
  }
});
