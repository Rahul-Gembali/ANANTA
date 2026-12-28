import { T, V } from "./mesh";
import { clamp, random } from "./drive.ts";

// One transparent draw on the driving camera. Camera-relative wrapping
// keeps the same moving drops through turns and floating-origin changes.
export function showers(scene: T.Scene) {
  const count = 4700,
    randomValue = random(45312);
  const drops = Array.from({ length: count }, () => ({
    near: randomValue() < 0.45,
    x: randomValue() * 32,
    y: randomValue() * 22,
    z: randomValue() * 32,
    fall: 6 + randomValue() * 6,
    width: 0.003 + randomValue() * 0.007,
    flow: 0.65 + 0.55 * randomValue(),
    light: 0.29 + randomValue() * 0.39,
    duration: 0.011 + randomValue() * 0.019,
  }));
  const positions = new T.BufferAttribute(
    new Float32Array(count * 12),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const colors = new T.BufferAttribute(
    new Float32Array(count * 16),
    4,
  ).setUsage(T.DynamicDrawUsage);
  const indices = [];
  for (let i = 0; i < count; i++) {
    const k = i * 4;
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", positions);
  g.setAttribute("color", colors);
  g.setIndex(indices);
  g.boundingSphere = new T.Sphere(V(), 18);
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(g, mat);
  mesh.visible = false;
  mesh.layers.set(1);
  mesh.renderOrder = 9;
  scene.add(mesh);
  const forward = V(),
    ray = V(),
    axis = V(),
    motion = V();
  const wrap = (x, size) => x - size * Math.floor(x / size + 0.5);
  let windDistance = 0;
  return (
    camera: T.PerspectiveCamera,
    p,
    mode,
    t,
    dt,
    ox,
    os,
    low,
    inside,
    lights,
  ) => {
    const storm = mode.weather === "Storm";
    mesh.visible =
      (storm || mode.weather === "Rain") && mode.weatherIntensity > 0;
    if (!mesh.visible) return;
    const speed = Math.abs(p.v);
    const wind = (0.4 + 0.057 * mode.wind) * (storm ? 1.7 : 1);
    windDistance += dt * wind;
    const eye = camera.position;
    mesh.position.copy(eye);
    camera.getWorldDirection(forward);
    const vx = p.v * Math.sin(p.yaw) + p.side * Math.cos(p.yaw);
    const vz = -p.v * Math.cos(p.yaw) + p.side * Math.sin(p.yaw);
    const total = Math.round(
      (count *
        (low || mode.mobile ? (camera.aspect < 0.8 ? 0.94 : 0.69) : 1) *
        (storm ? 1 : 0.8) *
        mode.weatherIntensity) /
        100,
    );
    let n = 0;
    for (let i = 0; i < total; i++) {
      const q = drops[i];
      // Spend more of the same particle budget close to the lens.
      const radius = q.near ? 8 : 16,
        halfHeight = q.near ? 7 : 11;
      const x = wrap(q.x + windDistance * q.flow - eye.x - ox, radius * 2);
      const y = wrap(q.y - t * q.fall - eye.y, halfHeight * 2);
      const z = wrap(q.z + windDistance * 0.21 - eye.z + os, radius * 2);
      ray.set(x, y, z);
      const depth = ray.dot(forward);
      if (depth < (inside ? 1.1 : 0.55) || ray.lengthSq() > radius * radius)
        continue;
      const distance = ray.length();
      const fade =
        clamp((radius - distance) / (radius * 0.29)) *
        clamp((depth - (inside ? 1.1 : 0.55)) / 1.8) *
        clamp((halfHeight - Math.abs(y)) * 0.6);
      const inBeam =
        lights &&
        y < -0.3 &&
        depth > 4 &&
        Math.abs(x * Math.cos(p.yaw) + z * Math.sin(p.yaw)) < 3;
      const alpha = q.light * fade * (storm ? 1.1 : 0.91) * (inBeam ? 1.5 : 1);
      // Exposure follows relative velocity. At speed the drops fan out
      // around the direction of travel instead of falling in parallel.
      motion
        .set(wind * q.flow - vx, -q.fall, wind * 0.21 - vz)
        .multiplyScalar(q.duration / (1 + speed * 0.02));
      axis
        .crossVectors(ray, motion)
        .normalize()
        .multiplyScalar(q.width + depth * 0.00085);
      for (let k = 0; k < 4; k++) {
        const a = k < 2 ? 0 : 1,
          b = (k % 2 ? 1 : -1) * (a ? 0.48 : 1);
        positions.setXYZ(
          n + k,
          x - a * motion.x + b * axis.x,
          y - a * motion.y + b * axis.y,
          z - a * motion.z + b * axis.z,
        );
        colors.setXYZW(
          n + k,
          inBeam ? 1 : 0.68,
          inBeam ? 0.89 : 0.82,
          inBeam ? 0.72 : 1,
          alpha * (a ? 0.025 : 1),
        );
      }
      n += 4;
    }
    g.setDrawRange(0, (n / 4) * 6);
    for (const a of [positions, colors]) {
      a.clearUpdateRanges();
      if (n) a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  };
}
