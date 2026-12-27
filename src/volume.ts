import { T, V, place } from "./mesh";
import { clamp } from "./drive.ts";

// Integrate extinction back to front. A single indexed mesh samples a frustum
// of world-space mist, including the portion above the horizon. Opaque
// geometry depth-tests away all the slices behind each surface.
export function atmosphereVolume(scene: T.Scene) {
  const nx = 26,
    ny = 16,
    count = 28,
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
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  const point = V(),
    dir = V(),
    sun = V();
  return function update(
    cam: T.PerspectiveCamera,
    atm,
    ox,
    os,
    t,
    o,
    low,
    car,
    yaw,
    headlights,
  ) {
    mesh.visible = o.volumetric;
    if (!mesh.visible) return;
    const sy = Math.sin(yaw),
      cy = Math.cos(yaw);
    const slices = low
        ? 8
        : o.quality === "Ultra"
          ? count
          : o.quality === "High"
            ? 22
            : 14,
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
            0.68 +
            0.32 * Math.sin(x * 0.06 + z * 0.034 + y * 0.19) +
            0.3 *
              Math.sin(z * 0.13 - y * 0.31) *
              Math.cos(x * 0.096 + y * 0.21);
          const extinction =
            density *
            (o.weather === "Fog" ? 1.56 : 1.12) *
            plume *
            Math.exp(-Math.max(-3, y - car.y) / 9);
          const alpha = 1 - Math.exp(-extinction * (far - near) * dir.length());
          const forward =
            strength * Math.pow(Math.max(0, dir.normalize().dot(sun)), 8) * 1.8;
          // Local single-scattering approximation inside both headlight cones.
          let beam = 0;
          if (headlights) {
            const dx = point.x - car.x,
              dz = point.z - car.z;
            const along = dx * sy - dz * cy - 2;
            if (along > 0 && along < 35) {
              const across = Math.abs(dx * cy + dz * sy) - 0.71 - along * 0.052;
              const level = y - car.y - 0.69 + 0.036 * along;
              const radius = 0.32 + along * 0.165;
              beam =
                5.4 *
                Math.exp(
                  -(across * across + level * level * 2) / (radius * radius),
                ) *
                Math.exp(-along * 0.12) *
                clamp(along * 0.6);
            }
          }
          xyz.setXYZ(idx, point.x, y, point.z);
          rgba.setXYZW(
            idx++,
            c.r + light.r * forward + beam,
            c.g + light.g * forward + beam * 0.83,
            c.b + light.b * forward + beam * 0.55,
            alpha,
          );
        }
    }
    xyz.needsUpdate = rgba.needsUpdate = true;
  };
}
