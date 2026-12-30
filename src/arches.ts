import * as T from "three/webgpu";
import { chassis } from "./chassis.ts";

// The Mint sports meshes are single welded shells, including the wheels.
// Subtract four faceted wheel wells once at import, interpolating all the
// original corner attributes where the cutting planes cross a triangle.
type Vertex = number[];
type Plane = (v: Vertex) => number;
function split(poly: Vertex[], dist: Plane) {
  const outside: Vertex[] = [],
    inside: Vertex[] = [];
  let a = poly[poly.length - 1],
    da = dist(a);
  for (const b of poly) {
    const db = dist(b);
    if (da > 0 !== db > 0) {
      const t = da / (da - db),
        cut = a.map((x, i) => x + (b[i] - x) * t);
      inside.push(cut);
      outside.push(cut);
    }
    (db > 0 ? outside : inside).push(b);
    a = b;
    da = db;
  }
  return { inside, outside };
}
export const aperture = (id: number) => chassis[id].radius + 0.043;
export function wells(g: T.BufferGeometry, id: number) {
  const { front, rear } = chassis[id],
    radius = aperture(id);
  const attrs = g.attributes,
    ix = g.index.array,
    vertices: Vertex[] = [];
  for (let j = 0; j < attrs.position.count; j++) {
    const v = [];
    for (const name of ["position", "normal", "uv"]) {
      const a = attrs[name];
      for (let k = 0; k < a.itemSize; k++) v.push(a.array[j * a.itemSize + k]);
    }
    vertices.push(v);
  }
  const holes = [];
  for (const side of [-1, 1])
    for (const z of [-front, rear]) {
      const y = chassis[id].radius;
      const planes: Plane[] = [(v) => 0.51 - side * v[0]];
      // A vertical opening below the hub prevents leftover tread at the sides.
      for (let i = 0; i <= 20; i++) {
        const angle = (i * Math.PI) / 20,
          s = Math.sin(angle),
          c = Math.cos(angle);
        planes.push((v) => (v[1] - y) * s + (v[2] - z) * c - radius);
      }
      holes.push({ z, side, planes });
    }
  const indices: number[] = [],
    map = new Map<Vertex, number>(),
    pos: number[] = [],
    norm: number[] = [],
    uv: number[] = [];
  function emit(v: Vertex) {
    let slot = map.get(v);
    if (slot === undefined) {
      slot = map.size;
      map.set(v, slot);
      pos.push(v[0], v[1], v[2]);
      norm.push(v[3], v[4], v[5]);
      uv.push(v[6], v[7]);
    }
    indices.push(slot);
  }
  function output(poly: Vertex[]) {
    for (let j = 2; j < poly.length; j++) {
      emit(poly[0]);
      emit(poly[j - 1]);
      emit(poly[j]);
    }
  }
  for (let i = 0; i < ix.length; i += 3) {
    const a = vertices[ix[i]],
      b = vertices[ix[i + 1]],
      c = vertices[ix[i + 2]];
    let pieces = [[a, b, c]];
    for (const hole of holes) {
      if (
        Math.max(a[0] * hole.side, b[0] * hole.side, c[0] * hole.side) < 0.51 ||
        Math.min(a[2], b[2], c[2]) > hole.z + radius ||
        Math.max(a[2], b[2], c[2]) < hole.z - radius ||
        Math.min(a[1], b[1], c[1]) > radius + chassis[id].radius
      )
        continue;
      const next: Vertex[][] = [];
      for (let poly of pieces) {
        if (hole.planes.some((plane) => poly.every((v) => plane(v) > 0))) {
          next.push(poly);
          continue;
        }
        for (const plane of hole.planes) {
          const { inside, outside } = split(poly, plane);
          if (outside.length >= 3) next.push(outside);
          if (inside.length < 3) break;
          poly = inside;
        }
      }
      pieces = next;
    }
    for (const piece of pieces) output(piece);
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.Float32BufferAttribute(norm, 3));
  out.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  out.setIndex(indices);
  out.normalizeNormals();
  out.computeBoundingSphere();
  out.userData.keep = true;
  return out;
}
