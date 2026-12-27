import { T, V, place } from "./mesh";
import { clamp } from "./drive.ts";

// Integrate extinction back to front. A single indexed mesh samples a frustum
// of world-space mist, including the portion above the horizon. Opaque
// geometry depth-tests away all the slices behind each surface.
export function atmosphereVolume(scene: T.Scene) {
  const nx = 16,
    ny = 10,
    count = 16,
    verts = (nx + 1) * (ny + 1) * count;
  const geometry = new T.BufferGeometry();
  const xyz = new T.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const rgba = new T.BufferAttribute(new Float32Array(verts * 4), 4).setUsage(
    T.DynamicDrawUsage,
  );
  const indices = [];
  for (let n = 0; n < count; n++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = (n * (ny + 1) + j) * (nx + 1) + i,
          b = a + nx + 1;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
  geometry.setIndex(indices);
  geometry.setAttribute("position", xyz);
  geometry.setAttribute("color", rgba);
  const mesh = place(
    scene,
    geometry,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      fog: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  const point = V(),
    dir = V(),
    sun = V();
  return function update(cam: T.PerspectiveCamera, atm, ox, os, t, o, low) {
    mesh.visible = o.volumetric;
    if (!mesh.visible) return;
    const slices = low ? 6 : count,
      m = cam.projectionMatrix.elements;
    geometry.setDrawRange(0, slices * nx * ny * 6);
    sun.subVectors(atm.sun.position, atm.sun.target.position).normalize();
    const fog = atm.fog,
      c = fog.color,
      light = atm.sun.color,
      density = fog.density;
    const strength = clamp(atm.sun.intensity * 0.3);
    let idx = 0;
    for (let n = slices; n > 0; n--) {
      const far = 210 * (n / slices) ** 2,
        near = 210 * ((n - 1) / slices) ** 2;
      const d = (far + near) * 0.5 + 3;
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          dir
            .set(
              ((2 * i) / nx - 1 + m[8]) / m[0],
              ((2 * j) / ny - 1 + m[9]) / m[5],
              -1,
            )
            .applyQuaternion(cam.quaternion);
          point.copy(cam.position).addScaledVector(dir, d);
          const x = point.x + ox + t * (0.14 + o.wind * 0.025),
            z = point.z - os,
            y = point.y;
          const plume =
            0.55 +
            0.24 * Math.sin(x * 0.06 + z * 0.034 + y * 0.19) +
            0.21 *
              Math.sin(z * 0.13 - y * 0.31) *
              Math.cos(x * 0.096 + y * 0.21);
          const extinction =
            density *
            (o.weather === "Fog" ? 1.18 : 0.59) *
            plume *
            Math.exp(-Math.max(-5, y) / 14);
          const alpha = 1 - Math.exp(-extinction * (far - near) * dir.length());
          const forward =
            strength * Math.pow(Math.max(0, dir.normalize().dot(sun)), 8) * 1.8;
          xyz.setXYZ(idx, point.x, y, point.z);
          rgba.setXYZW(
            idx++,
            c.r + light.r * forward,
            c.g + light.g * forward,
            c.b + light.b * forward,
            alpha,
          );
        }
    }
    xyz.needsUpdate = rgba.needsUpdate = true;
  };
}
