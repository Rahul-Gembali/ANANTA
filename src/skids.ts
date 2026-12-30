import { chassis } from "./chassis.ts";
// @vehicle/skids — sample tyre contact at the physics rate, independent of FPS.
// Two strips share one bounded dynamic buffer. World coordinates survive rebasing.
import { T } from "./mesh";
import { clamp, mix, type Driver, type Road } from "./drive.ts";
export function skidMarks(scene: T.Scene) {
  const limit = 384;
  const record = () => ({
    x: 0,
    s: 0,
    sin: 0,
    cos: 1,
    alpha: 0,
    height: new Float32Array(4),
  });
  const edges = [-1.028, -0.772, 0.772, 1.028];
  function copy(
    dst: ReturnType<typeof record>,
    src: ReturnType<typeof record>,
  ) {
    const height = dst.height;
    height.set(src.height);
    Object.assign(dst, src, { height });
  }
  const segments = Array.from({ length: limit }, () => ({
    a: record(),
    b: record(),
    born: -100,
  }));
  let next = 0,
    linked = false,
    time = 0,
    until = 0;
  const prev = record();
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(
    new Float32Array(limit * 8 * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const color = new T.BufferAttribute(
    new Float32Array(limit * 8 * 4),
    4,
  ).setUsage(T.DynamicDrawUsage);
  const index = [];
  for (let i = 0; i < limit * 8; i += 4)
    index.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  geo.setIndex(index);
  geo.setAttribute("position", pos);
  geo.setAttribute("color", color);
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geo, mat);
  mesh.visible = false;
  mesh.layers.set(1);
  mesh.renderOrder = 1;
  scene.add(mesh);
  function reset() {
    linked = false;
    until = 0;
    mesh.visible = false;
    for (const q of segments) q.born = -100;
  }
  function sample(p: Driver, dt: number, wet: boolean, road: Road, id: number) {
    time += dt;
    const sliding =
      p.drift >= 0.17 && Math.abs(p.side) >= 1.4 ? p.drift * p.slip : 0;
    const strength = Math.max(sliding, p.tyreSlip, p.brakeLock);
    if (strength < 0.15 || p.v < 3 || p.impact > 0.24) {
      linked = false;
      return;
    }
    const sin = Math.sin(p.yaw),
      cos = Math.cos(p.yaw);
    const { track, rear } = chassis[id];
    edges[0] = -track - 0.124;
    edges[1] = -track + 0.124;
    edges[2] = track - 0.124;
    edges[3] = track + 0.124;
    const x = p.x - sin * rear,
      s = p.s - cos * rear;
    const d = Math.hypot(x - prev.x, s - prev.s);
    if (linked && d < 0.46) return;
    const q = segments[next];
    const append = linked && d < 3;
    if (append) copy(q.a, prev);
    Object.assign(prev, {
      x,
      s,
      sin,
      cos,
      alpha: (wet ? 0.15 : 0.59) * clamp(strength * 1.45),
    });
    // Sample heights once on the same 4 m pavement spans as the road.
    for (let i = 0; i < 4; i++) {
      const t = s - edges[i] * sin,
        a = Math.floor(t / 4) * 4;
      prev.height[i] =
        0.031 + (road.city ? 0 : mix(road.y(a), road.y(a + 4), (t - a) / 4));
    }
    linked = true;
    if (!append) return;
    copy(q.b, prev);
    q.born = time;
    until = time + 7;
    next = (next + 1) % limit;
  }
  function draw(ox: number, os: number) {
    mesh.visible = time < until;
    if (!mesh.visible) return;
    let n = 0;
    for (const q of segments) {
      const fade = clamp((7 - time + q.born) * 0.5);
      if (!fade) continue;
      for (let i = 0; i < 4; i += 2) {
        for (let j = 0; j < 2; j++) {
          const end = j ? q.b : q.a;
          for (let k = i; k < i + 2; k++) {
            const lateral = edges[k];
            pos.setXYZ(
              n,
              end.x + lateral * end.cos - ox,
              end.height[k],
              os - end.s + lateral * end.sin,
            );
            color.setXYZW(n++, 0.009, 0.009, 0.012, fade * end.alpha);
          }
        }
      }
    }
    geo.setDrawRange(0, (n / 4) * 6);
    for (const attr of [pos, color]) {
      attr.clearUpdateRanges();
      if (n) attr.addUpdateRange(0, n * attr.itemSize);
      attr.needsUpdate = true;
    }
    geo.computeBoundingSphere();
  }
  return { sample, draw, reset };
}
