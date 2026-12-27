import { T, V } from "./mesh";
import { surface } from "./assets";
import {
  Fn,
  If,
  Loop,
  vec2,
  vec3,
  uv,
  uniform,
  texture,
  normalMap,
  positionView,
  positionLocal,
  normalWorld,
  positionWorld,
  cameraPosition,
  parallaxDirection,
  fract,
  sin,
  dot,
  normalize,
  float,
  materialColor,
  materialRoughness,
  abs,
  fwidth,
  max,
} from "three/tsl";

// @surface/road — intersect the eye ray with the scanned asphalt height field.
// All PBR channels share the interpolated hit UV, including cracks and cavity occlusion.
const relief = uniform(0);
export function asphalt() {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide });
  const height = surface("asphaltHeight", false),
    packed = surface("asphalt_02_arm", false);
  const coords = Fn(() => {
    const at = uv().toVar();
    const fade = positionView.length().smoothstep(5, 32).oneMinus().mul(relief);
    const view = vec3(parallaxDirection as any).toVar();
    If(fade.greaterThan(0.00001), () => {
      const step = view.xy
        .div(max(abs(view.z), 0.135))
        .mul(fade.div(12))
        .toVar();
      const cursor = uv().add(step.mul(5)).toVar();
      const gap = texture(height, cursor).level(float(0)).r.oneMinus().toVar();
      const previous = float(1).toVar();
      const depth = float(0).toVar();
      Loop(12, () => {
        If(gap.greaterThan(0), () => {
          previous.assign(gap);
          cursor.subAssign(step);
          depth.addAssign(1 / 12);
          gap.assign(
            texture(height, cursor).level(float(0)).r.oneMinus().sub(depth),
          );
        });
      });
      const refine = gap.negate().div(previous.sub(gap).max(0.00001)).clamp();
      at.assign(cursor.add(step.mul(refine)));
    });
    return at;
  })();
  const arm = texture(packed, coords);
  m.colorNode = texture(surface("asphalt_02_Diffuse"), coords).rgb.mul(
    materialColor.rgb,
  );
  m.normalNode = normalMap(
    texture(surface("asphalt_02_nor_gl", false), coords),
    vec2(0.78),
  );
  m.aoNode = arm.r;
  m.roughnessNode = arm.g.mul(materialRoughness);
  m.userData.keep = true;
  return m;
}
const flakes = uniform(1),
  sunDir = uniform(V()),
  sunlight = uniform(1);
export function finishPaint(m: T.MeshPhysicalNodeMaterial) {
  // Object-space flake positions remain fixed on the body as the wheels turn.
  // A derivative fade suppresses sub-pixel scintillation at a distance.
  m.emissiveNode = Fn(() => {
    const p = positionLocal.mul(122).toVar();
    const cell = p.floor().toVar();
    const rnd = fract(sin(dot(cell, vec3(12.157, 78.59, 37.71))).mul(4375.35));
    const twist = fract(rnd.mul(vec3(17, 31, 43))).sub(0.5);
    const half = normalize(
      sunDir.add(cameraPosition.sub(positionWorld).normalize()),
    );
    const sparkle = dot(normalize(normalWorld.add(twist.mul(1.25))), half)
      .clamp()
      .pow(64);
    const area = fwidth(p).length().smoothstep(0.45, 2.1).oneMinus();
    const fleck = fract(p).sub(0.5).length().smoothstep(0.15, 0.52).oneMinus();
    return vec3(1, 0.91, 0.77)
      .mul(sparkle)
      .mul(rnd.smoothstep(0.48, 0.92))
      .mul(fleck)
      .mul(area)
      .mul(flakes)
      .mul(sunlight)
      .mul(4.5);
  })();
}
export function updateSurfaces(atm, o, low) {
  relief.value = o.parallax && !low ? 0.0036 : 0;
  flakes.value = o.flakes ? 1 : 0;
  sunDir.value
    .subVectors(atm.sun.position, atm.sun.target.position)
    .normalize();
  sunlight.value = Math.min(1, atm.sun.intensity * 0.32);
}
