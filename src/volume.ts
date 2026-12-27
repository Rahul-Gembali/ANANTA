import { T, V } from "./mesh";
import { random, clamp } from "./drive.ts";
import {
  uniform,
  Fn,
  Loop,
  If,
  vec2,
  vec3,
  vec4,
  float,
  texture3D,
  uv,
  rtt,
  exp,
  abs,
  mix,
} from "three/tsl";

// A repeatable density volume shared by the mist and the cumulus layer.
function noiseField() {
  const r = random(976),
    n = 32,
    a = new Uint8Array(n ** 3);
  for (let i = 0; i < a.length; i++) a[i] = Math.floor(256 * r());
  const field = new T.Data3DTexture(a, n, n, n);
  field.format = T.RedFormat;
  field.wrapS = field.wrapT = field.wrapR = T.RepeatWrapping;
  field.minFilter = field.magFilter = T.LinearFilter;
  field.needsUpdate = true;
  return field;
}
export function airPass(camera: T.PerspectiveCamera, depth) {
  const field = noiseField();
  const origin = uniform(V()),
    wind = uniform(V()),
    sun = uniform(V()),
    light = uniform(new T.Color()),
    fog = uniform(new T.Color());
  const orientation = uniform(new T.Matrix4()),
    projection = uniform(new T.Vector4()),
    resolution = uniform(new T.Vector2());
  const density = uniform(0),
    amount = uniform(0),
    day = uniform(1),
    seed = uniform(0),
    head = uniform(0),
    car = uniform(V()),
    axis = uniform(V());
  const sample = (p) => texture3D(field, p).level(float(0)).r;
  const distance = (st) =>
    float(0.044).div(float(1).sub(depth.sample(st).r.mul(1 - 0.044 / 1200)));
  const air = Fn(() => {
    const coord = uv();
    const raw = orientation.mul(
      vec4(
        coord
          .mul(vec2(2, -2))
          .add(vec2(-1, 1))
          .add(projection.zw)
          .mul(projection.xy),
        -1,
        0,
      ),
    ).xyz;
    const dir = raw.normalize().toVar();
    const z = distance(coord).mul(raw.length()).toVar();
    const color = vec3(0).toVar(),
      through = float(1).toVar();
    const facing = dir.dot(sun).clamp().pow(9);
    If(density.greaterThan(0), () => {
      const length = z.min(200).div(8);
      Loop(8, ({ i }) => {
        const p = dir
          .mul(length.mul(float(i).add(0.5)))
          .add(origin)
          .toVar();
        const wav = sample(p.add(wind).mul(0.0029).add(seed));
        const height = exp(p.y.sub(car.y).max(0).mul(-0.12));
        const a = exp(
          length.mul(density).mul(wav.add(0.32)).mul(height).negate(),
        ).oneMinus();
        const offset = p.sub(car),
          along = offset.dot(axis);
        const radial = offset.sub(axis.mul(along));
        const cone = exp(
          radial
            .dot(radial)
            .negate()
            .div(along.mul(0.13).add(1.2).max(0.3).pow(2)),
        );
        const beam = cone
          .mul(head)
          .mul(along.smoothstep(1, 4))
          .mul(along.smoothstep(7, 34).oneMinus());
        color.addAssign(
          fog.rgb
            .add(light.mul(facing).mul(0.63))
            .add(vec3(1, 0.86, 0.66).mul(beam))
            .mul(a)
            .mul(through),
        );
        through.mulAssign(a.oneMinus());
      });
    });
    If(
      amount
        .greaterThan(0)
        .and(z.greaterThan(900))
        .and(dir.y.greaterThan(0.02)),
      () => {
        const edge = dir.y.smoothstep(0.02, 0.18);
        const base = origin.add(wind.mul(3)).mul(0.00032).add(seed);
        Loop(12, ({ i }) => {
          const h = float(i).add(0.5).div(12);
          const p = base
            .add(dir.mul(h.mul(0.034).add(0.061).div(dir.y.max(0.06))))
            .toVar();
          const cloud = sample(p)
            .mul(0.65)
            .add(sample(p.mul(2.51)).mul(0.25))
            .add(sample(p.mul(6.2)).mul(0.1));
          const profile = h.mul(h.oneMinus()).mul(4);
          const a = cloud
            .add(amount)
            .add(profile.mul(0.2))
            .smoothstep(0.79, 1.08)
            .mul(edge)
            .mul(0.39);
          const shade = sample(p.add(sun.mul(0.015)))
            .oneMinus()
            .mul(0.58)
            .add(h.mul(0.55));
          const tint = mix(
            vec3(0.31, 0.36, 0.47).mul(day),
            light.mul(1.47),
            shade.clamp(),
          ).add(light.mul(facing).mul(0.48));
          color.addAssign(tint.mul(a).mul(through));
          through.mulAssign(a.oneMinus());
        });
      },
    );
    return vec4(color, through);
  })();
  const half = rtt(air).setResolutionScale(0.5);
  // Reconstruct only from half-resolution samples covering the same surface.
  // If none do, leave thin foreground silhouettes untouched.
  function blend(st, base) {
    const q = st.mul(resolution).sub(0.5),
      dc = distance(st).toVar();
    const sum = vec4(0).toVar(),
      weight = float(0).toVar();
    for (const x of [0, 1])
      for (const y of [0, 1]) {
        const tap = q
          .floor()
          .add(vec2(x + 0.5, y + 0.5))
          .div(resolution);
        const err = abs(distance(tap).sub(dc)).div(dc.max(0.1));
        const bilinear = vec2(1).sub(abs(q.fract().sub(vec2(x, y))));
        const w = err
          .smoothstep(0.025, 0.18)
          .oneMinus()
          .mul(bilinear.x)
          .mul(bilinear.y);
        sum.addAssign(half.sample(tap).mul(w));
        weight.addAssign(w);
      }
    const divisor = weight.max(0.025);
    return sum.rgb
      .div(divisor)
      .add(base.mul(sum.a.add(divisor.sub(weight)).div(divisor)));
  }
  const size = new T.Vector2();
  function update(renderer, p, atm, mode, t, ox, os, lights) {
    const m = camera.projectionMatrix.elements;
    orientation.value.copy(camera.matrixWorld);
    projection.value.set(1 / m[0], 1 / m[5], m[8], m[9]);
    renderer.getDrawingBufferSize(size);
    resolution.value.copy(size).multiplyScalar(0.5).floor();
    origin.value.copy(camera.position).add(V(ox, 0, -os));
    car.value.set(p.x, atm.sun.target.position.y + 0.6, -p.s);
    axis.value.set(Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    wind.value.set(t * (0.32 + mode.wind * 0.04), 0, t * 0.29);
    seed.value = mode.seed * 0.113;
    sun.value.subVectors(atm.sun.position, atm.sun.target.position).normalize();
    day.value = clamp(atm.sun.intensity * 0.41, 0.08, 1);
    light.value.copy(atm.sun.color).multiplyScalar(day.value);
    fog.value.copy(atm.fog.color);
    head.value = lights ? 1.15 : 0;
    density.value = mode.volumetric
      ? atm.fog.density * (mode.weather === "Fog" ? 1.48 : 0.53)
      : 0;
    amount.value = mode.clouds ? (mode.weather === "Clear" ? 0.17 : 0.34) : 0;
  }
  return { blend, update };
}
