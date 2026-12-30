import { chassis } from "./chassis.ts";
import { T, V } from "./mesh";
import { rand, clamp } from "./drive.ts";
import {
  Fn,
  Loop,
  float,
  vec3,
  dot,
  sin,
  exp,
  uniform,
  positionGeometry,
  positionWorld,
  cameraPosition,
} from "three/tsl";

// @vehicle/smoke — integrate density along the viewing chord of each
// expanding puff. Uniform scale and no rotation keep the two ray spaces aligned.
export function tyreSmoke(scene: T.Scene) {
  const light = uniform(V()),
    tint = uniform(new T.Color()),
    sky = uniform(0),
    time = uniform(0);
  const life = uniform(0).onObjectUpdate(
    ({ object }) => object.userData.density,
  );
  const m = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
  });
  const ray = positionWorld.sub(cameraPosition).normalize();
  const q = positionGeometry;
  m.opacityNode = Fn(() => {
    const half = dot(q, ray).negate().clamp().toVar();
    const density = float(0).toVar();
    Loop(6, ({ i }) => {
      const point = q.add(ray.mul(half).mul(float(i).add(0.5).div(3))).toVar();
      const wave = point
        .mul(6)
        .add(positionWorld.mul(2.3))
        .add(vec3(time, time.mul(-1.3), time.mul(0.72)));
      const noise = sin(wave.x.add(sin(wave.y))).mul(sin(wave.z.add(wave.y)));
      density.addAssign(
        dot(point, point).oneMinus().clamp().mul(noise.mul(0.58).add(0.62)),
      );
    });
    return exp(density.mul(half).mul(life).mul(-0.65)).oneMinus();
  })();
  const rim = dot(ray, light).clamp().pow(5);
  m.colorNode = vec3(0.79, 0.84, 0.94)
    .mul(sky)
    .add(tint.mul(rim.mul(0.42).add(dot(q, light).mul(0.22)).add(0.32)));
  const geo = new T.SphereGeometry(1, 14, 10);
  const bank = Array.from({ length: 28 }, (_, i) => {
    const mesh = new T.Mesh(geo, m);
    mesh.layers.set(1);
    mesh.visible = false;
    mesh.renderOrder = 3;
    scene.add(mesh);
    return { mesh, age: 2, x: 0, y: 0, s: 0, k: rand(i + 17), strength: 0 };
  });
  let next = 0,
    acc = 0;
  function reset() {
    next = acc = 0;
    for (const a of bank) {
      a.age = 2;
      a.mesh.visible = false;
    }
  }
  function update(p, road, dt, ox, os, mode, input, atm, low) {
    if (!mode.smoke || mode.weather === "Rain" || mode.weather === "Storm") {
      reset();
      return;
    }
    time.value += dt;
    light.value
      .subVectors(atm.sun.position, atm.sun.target.position)
      .normalize();
    tint.value.copy(atm.sun.color).multiplyScalar(atm.sun.intensity * 0.36);
    sky.value = 0.055 + clamp(atm.sun.intensity * 0.15) * 0.47;
    const strength = Math.max(
      p.slip,
      input.hand ? input.gas : 0,
      p.brakeLock * clamp((Math.abs(p.v) - 8) / 18),
    );
    const rate = (low ? 5 : 10) + p.drift * (low ? 6 : 7);
    acc = strength > 0.12 ? acc + dt * rate : 0;
    const { track, rear } = chassis[mode.car];
    const u = Math.sin(p.yaw),
      v = Math.cos(p.yaw);
    while (acc >= 1) {
      acc--;
      for (const side of [-track, track]) {
        const a = bank[next];
        next = (next + 1) % (low ? 14 : bank.length);
        a.age = 0;
        a.strength = strength * (1 + p.drift * 0.24);
        // Interpolate emission between frames so plumes stay spaced under load.
        const lag = Math.min(dt, acc / rate);
        a.s = p.s - v * rear - u * side - lag * (p.v * v - p.side * u);
        a.x = p.x - u * rear + v * side - lag * (p.v * u + p.side * v);
        a.y = road.y(a.s) + 0.19;
      }
    }
    for (const a of bank) {
      if (a.age >= 1.4) continue;
      a.age += dt;
      const f = a.age / 1.4;
      a.mesh.visible = f < 1;
      a.mesh.scale.setScalar(0.26 + Math.sqrt(f) * (0.91 + a.k * 0.45));
      a.mesh.userData.density = (1 - f) ** 2 * a.strength * 0.53;
      a.mesh.position.set(
        a.x - ox + f * ((a.k - 0.5) * 1.6 + mode.wind * 0.022),
        a.y + f * (0.54 + a.k * 0.36),
        os - a.s + f * (0.5 + a.k),
      );
    }
  }
  return { update, reset };
}
