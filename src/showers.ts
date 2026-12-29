import { T, V, tex, canvas } from "./mesh";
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
  const flake = mat.clone();
  flake.map = tex(
    canvas(32, 32, (c) => {
      const grad = c.createRadialGradient(16, 16, 1, 16, 16, 16);
      grad.addColorStop(0, "#fff");
      grad.addColorStop(0.5, "#ffffffeb");
      grad.addColorStop(1, "#ffffff00");
      c.fillStyle = grad;
      c.fillRect(0, 0, 32, 32);
    }),
  );
  const coords = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) coords.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
  g.setAttribute("uv", new T.BufferAttribute(coords, 2));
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
    const snow = mode.weather === "Snow" || mode.flurry > 0;
    mesh.material = snow ? flake : mat;
    mesh.visible =
      (snow || storm || mode.weather === "Rain") && mode.weatherIntensity > 0;
    if (!mesh.visible) return;
    const speed = Math.abs(p.v);
    const wind = (0.4 + 0.057 * mode.wind) * (storm ? 1.7 : 1);
    windDistance += dt * wind;
    const eye = camera.position;
    mesh.position.copy(eye);
    camera.getWorldDirection(forward);
    const right = V().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = V().setFromMatrixColumn(camera.matrixWorld, 1);
    const vx = p.v * Math.sin(p.yaw) + p.side * Math.cos(p.yaw);
    const vz = -p.v * Math.cos(p.yaw) + p.side * Math.sin(p.yaw);
    const total = Math.round(
      (count *
        (low || mode.mobile ? (camera.aspect < 0.8 ? 0.94 : 0.69) : 1) *
        (storm || snow ? 1 : 0.8) *
        mode.weatherIntensity) /
        100,
    );
    let n = 0;
    for (let i = 0; i < total; i++) {
      const q = drops[i];
      // Spend more of the same particle budget close to the lens.
      const radius = q.near ? 8 : 16,
        halfHeight = q.near ? 7 : 11;
      const flutter = snow ? Math.sin(t * q.flow * 1.7 + q.y) * 0.48 : 0;
      const x = wrap(
        flutter + q.x + windDistance * q.flow - eye.x - ox,
        radius * 2,
      );
      const y = wrap(
        q.y - t * q.fall * (snow ? 0.152 : 1) - eye.y,
        halfHeight * 2,
      );
      const z = wrap(
        q.z - flutter * 0.57 + windDistance * 0.21 - eye.z + os,
        radius * 2,
      );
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
      if (snow) {
        const radius =
          (0.012 + q.width * 1.85 + depth * 0.0017) * (1 + 0.25 * flutter);
        const density = mode.flurry
          ? mode.flurry *
            (0.54 + 0.14 * Math.sin(t * 0.42) + 0.12 * Math.sin(t * 0.14))
          : 1;
        const brightness = Math.min(
          1,
          fade * density * (q.light + 0.53) * (inBeam ? 1.45 : 1),
        );
        for (let k = 0; k < 4; k++) {
          const a = (k % 2 ? 1 : -1) * radius,
            b = (k < 2 ? 1 : -1) * radius;
          positions.setXYZ(
            n + k,
            x + a * right.x + b * up.x,
            y + a * right.y + b * up.y,
            z + a * right.z + b * up.z,
          );
          colors.setXYZW(n + k, inBeam ? 1 : 0.89, 0.95, 1, brightness);
        }
        n += 4;
        continue;
      }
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
