// @physics/fragments — one bounded draw for metal sparks and loose trim.
import { T } from "./mesh";
import { clamp, random, type Driver, type Road } from "./drive.ts";
import { playerHulls } from "./contact.ts";

export function fragments(scene: T.Scene) {
  const max = 52;
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ toneMapped: false }),
    max,
  );
  mesh.count = 0;
  mesh.boundingSphere = new T.Sphere(new T.Vector3(), 0);
  mesh.layers.set(1);
  mesh.visible = false;
  scene.add(mesh);
  const rng = random(7915),
    matrix = new T.Object3D(),
    color = new T.Color();
  const parts = Array.from({ length: max }, () => ({
    x: 0,
    y: 0,
    s: 0,
    vx: 0,
    vy: 0,
    vs: 0,
    life: 0,
    spark: false,
    size: 0,
  }));
  let previous: Driver["hit"] = null,
    cursor = 0;
  function reset() {
    for (const a of parts) a.life = 0;
    mesh.visible = false;
    previous = null;
  }
  function update(
    p: Driver,
    road: Road,
    car: number,
    dt: number,
    ox: number,
    os: number,
    enabled: boolean,
  ) {
    const hit = p.hit;
    if (!enabled) {
      if (mesh.visible) reset();
      previous = hit;
      return;
    }
    if (hit && hit !== previous) {
      previous = hit;
      const { halfWidth, halfLength } = playerHulls[car];
      const sn = Math.sin(hit.yaw),
        cs = Math.cos(hit.yaw);
      const x = hit.worldX + hit.x * halfWidth * cs - hit.z * halfLength * sn;
      const s = hit.worldS - hit.x * halfWidth * sn - hit.z * halfLength * cs;
      const force = clamp((hit.force - 4) / 16);
      const count = Math.floor(force * 30);
      for (let i = 0; i < count; i++) {
        const a = parts[cursor++ % max];
        a.spark = rng() < 0.37 + clamp(hit.scrape / 28) * 0.45;
        const speed = (a.spark ? 8 : 4) * (rng() + 0.45) * (0.5 + 0.5 * force);
        const angle = rng() * Math.PI * 2;
        a.x = x;
        a.s = s;
        a.y = road.y(s) + 0.34 + rng() * 0.26;
        a.vx = Math.sin(angle) * speed;
        a.vs = Math.cos(angle) * speed;
        a.vy = rng() * 3.8;
        a.life = a.spark ? 0.14 + rng() * 0.23 : 0.72 + rng() * 0.67;
        a.size = a.spark ? 0.011 + rng() * 0.011 : 0.026 + rng() * 0.047;
      }
    }
    let n = 0;
    for (const a of parts) {
      if (a.life <= 0) continue;
      a.life -= dt;
      a.x += a.vx * dt;
      a.s += a.vs * dt;
      a.vy -= 9.81 * dt;
      a.y += a.vy * dt;
      const ground = road.y(a.s) + 0.044;
      if (a.y < ground) {
        a.y = ground;
        a.vy = Math.abs(a.vy) * 0.36;
        a.vx *= 0.67;
        a.vs *= 0.67;
      }
      matrix.position.set(a.x - ox, a.y, os - a.s);
      const size = a.size * clamp(a.life * 9);
      if (a.spark) {
        matrix.lookAt(a.x - ox + a.vx, a.y + a.vy, os - a.s - a.vs);
        matrix.scale.set(size, size, size * 8);
        color.setRGB(1, 0.15 + 1.45 * a.life, 0.045);
      } else {
        matrix.rotation.set(a.life * 6, a.life * 13, a.life * 18);
        matrix.scale.set(size * 1.38, size * 0.34, size);
        color.setHex(0x343137);
      }
      matrix.updateMatrix();
      mesh.setMatrixAt(n, matrix.matrix);
      mesh.setColorAt(n++, color);
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  return { update, reset };
}
