import { T, V, canvas, tex, place, basic, shape } from "./mesh";
import { clamp, rand } from "./drive.ts";
// @vehicle/trails — a fixed-size ring, stored in absolute route coordinates
export function effects(scene: T.Scene) {
  const limit = 168,
    points = Array.from({ length: limit }, () => V());
  let head = 0,
    stamp = 0;
  const loc = new T.BufferAttribute(new Float32Array(limit * 3), 3);
  const g = new T.BufferGeometry();
  g.setAttribute("position", loc);
  const cloud = new T.Points(
    g,
    new T.PointsMaterial({
      color: 0xc8c1ab,
      size: 0.18,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  scene.add(cloud);
  cloud.frustumCulled = true;
  const fade = tex(
    canvas(128, 128, (c) => {
      for (let j = 0; j < 128; j++) {
        let u = j / 128;
        let grad = c.createLinearGradient(0, 0, 128, 0);
        for (let [i, a] of [
          [0, 0],
          [0.12, 0.1],
          [0.35, 0.82],
          [0.65, 0.82],
          [0.88, 0.1],
          [1, 0],
        ])
          grad.addColorStop(
            i,
            "rgba(255,221,160," + a * Math.sin(u * Math.PI) * u + ")",
          );
        c.fillStyle = grad;
        c.fillRect(0, j, 128, 1);
      }
    }),
  );
  const ix = [],
    uv = [],
    dots = [];
  for (let i = 0; i <= 16; i++) {
    for (let k of [0, 1]) {
      dots.push([0, 0, 0]);
      uv.push(k, 1 - i / 16);
    }
    if (i > 0) {
      let j = i * 2;
      ix.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  }
  const beam = place(
    scene,
    shape(dots, ix, uv),
    basic(0xffdfba, {
      map: fade,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.63,
      side: T.DoubleSide,
    }),
  );
  beam.frustumCulled = true;
  function reset() {
    stamp = 0;
    head = 0;
    points.forEach((v) => v.set(0, -500, 0));
    beam.visible = cloud.visible = false;
  }
  reset();
  function update(p, road, dt, ox, os, weather, lights) {
    let wet = weather === "Rain" || weather === "Storm",
      speed = Math.abs(p.v);
    stamp += dt * clamp(wet ? speed / 13 + p.drift * p.slip : 0, 0, 2) * 72;
    const sy = Math.sin(p.yaw),
      cy = Math.cos(p.yaw);
    while (stamp >= 1) {
      stamp--;
      const side = (head % 2 ? 1 : -1) * 0.95,
        x = p.x - sy * 1.65 + cy * side,
        s = p.s - cy * 1.65 - sy * side;
      points[head].set(x, road.y(s) + 0.18, s);
      head = (head + 1) % limit;
    }
    cloud.visible = wet;
    if (cloud.visible) {
      for (let i = 0; i < limit; i++) {
        let m = points[i];
        m.y += dt * (0.4 + rand(i) * 0.8);
        const fan = (i % 2 ? 1 : -1) * p.drift * p.slip * 2.9;
        m.x += dt * (rand(i + 343) - 0.5 + cy * fan);
        m.z -= dt * sy * fan;
        let age = (head + limit - i) % limit;
        loc.setXYZ(i, m.x - ox, age < 85 ? m.y : -900, os - m.z);
      }
      loc.needsUpdate = true;
      g.computeBoundingSphere();
      cloud.material.color.set(0xc0dfee);
      cloud.material.opacity = clamp(
        speed / 135 + p.drift * p.slip * 0.23,
        0,
        0.48,
      );
    }
    beam.visible = lights;
    if (lights) {
      const attr = beam.geometry.attributes.position;
      for (let i = 0; i <= 16; i++) {
        let d = 2.32 + i * 1.8;
        for (let k of [0, 1]) {
          let side = (k ? 1 : -1) * (1.1 + d * 0.163),
            s = p.s + d * cy - sy * side;
          attr.setXYZ(
            i * 2 + k,
            p.x + d * sy + cy * side - ox,
            road.y(s) + 0.047,
            os - s,
          );
        }
      }
      attr.needsUpdate = true;
      beam.geometry.computeBoundingSphere();
    }
  }
  return { reset, update };
}
