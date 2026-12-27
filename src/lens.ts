import { airPass } from "./volume";
import { T, V } from "./mesh";
import { clamp } from "./drive.ts";
import {
  Fn,
  If,
  Loop,
  output,
  pass,
  mrt,
  velocity,
  vec4,
  vec2,
  float,
  uniform,
  uv,
  sin,
  fract,
  dot,
  exp,
} from "three/tsl";

// @graphics/lens — linear HDR scene, per-object velocity and depth. The HUD
// is composed by the browser after this pass, so instruments never smear.
export function lens(
  renderer: T.WebGPURenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
) {
  // Keep mobile and large framebuffers within a smaller memory budget.
  const gpu = (renderer.backend as any).isWebGPUBackend;
  const gl = gpu ? null : (renderer.getContext() as WebGL2RenderingContext);
  const hdr = gpu || !!gl.getExtension("EXT_color_buffer_float");
  const aa =
    innerWidth * innerHeight < 1600000 &&
    (!matchMedia("(pointer:coarse)").matches ||
      innerWidth * innerHeight < 460000);
  const view = pass(scene, camera, { samples: aa ? 4 : 0 });
  const sharp = uniform(0).onObjectUpdate(({ object }) =>
    object?.userData.hero ? 1 : 0,
  );
  const buffers = mrt({ output, velocity: vec4(velocity, sharp, output.a) });
  buffers.setBlendMode("velocity", buffers.getBlendMode("output"));
  view.setMRT(buffers);
  const rgb = view.getTextureNode(),
    motion = view.getTextureNode("velocity"),
    depth = view.getTextureNode("depth");
  const air = airPass(camera, depth);
  const blur = uniform(0),
    clock = uniform(0),
    rays = uniform(0),
    heat = uniform(0);
  const sun = uniform(new T.Vector2()),
    aspect = uniform(1),
    haze = uniform(new T.Vector2()),
    width = uniform(0.12);
  const sunColor = uniform(new T.Color());
  const composite = Fn(() => {
    const st = uv(),
      flow = motion.sample(st).toVar();
    const protectedPixel = flow.z.smoothstep(0.08, 0.62);
    const offset = vec2(0).toVar();
    const delta = st.sub(haze).mul(vec2(aspect, 1)).div(width);
    // A hot plume rises from the projected exhaust, with turbulence moving up.
    const mask = exp(
      delta.x.mul(delta.x).mul(-1.9).sub(delta.y.mul(delta.y).mul(3.8)),
    );
    const phase = st.y
      .mul(118)
      .add(clock.mul(8))
      .add(sin(st.x.mul(73).sub(clock.mul(4))).mul(2));
    offset.assign(
      vec2(sin(phase), sin(phase.mul(0.83).add(st.x.mul(128))))
        .mul(heat)
        .mul(mask)
        .mul(protectedPixel.oneMinus()),
    );
    const source = st.add(offset).clamp();
    const color = rgb.sample(source).rgb.toVar();
    const shift = flow.xy
      .mul(vec2(0.5, -0.5))
      .mul(blur)
      .mul(protectedPixel.oneMinus())
      .clamp(-0.014, 0.014);
    If(dot(shift, shift).greaterThan(0.000001), () => {
      const total = float(1).toVar();
      Loop(6, ({ i }) => {
        const tap = source.add(shift.mul(float(i).sub(2.5).div(5))).clamp();
        const weight = motion
          .sample(tap)
          .level(float(0))
          .z.smoothstep(0.04, 0.35)
          .oneMinus();
        color.addAssign(rgb.sample(tap).level(float(0)).rgb.mul(weight));
        total.addAssign(weight);
      });
      color.divAssign(total);
    });
    // Integrate sky visibility toward the actual solar disc. Depth occludes
    // the shafts at building edges and between individual branches.
    If(rays.greaterThan(0.001), () => {
      const line = sun.sub(st);
      const scatter = float(0).toVar();
      const jitter = fract(sin(dot(st, vec2(731.7, 161.28))).mul(5371.63));
      Loop(20, ({ i }) => {
        const f = float(i).add(jitter).div(20);
        const loc = st.add(line.mul(f));
        const sky = depth
          .sample(loc)
          .level(float(0))
          .r.smoothstep(0.99983, 0.999996);
        scatter.addAssign(sky.mul(f.mul(0.7).oneMinus()));
      });
      const dist = line.mul(vec2(aspect, 1)).length();
      const falloff = exp(dist.mul(-4.65));
      color.addAssign(
        sunColor
          .mul(rays)
          .mul(falloff)
          .mul(scatter.div(13))
          .mul(protectedPixel.oneMinus()),
      );
    });
    return vec4(air.blend(st, color), 1);
  })();
  const pipe = new T.RenderPipeline(renderer, composite);
  const lite = pass(scene, camera, { samples: 0 });
  const liteAir = airPass(camera, lite.getTextureNode("depth"));
  const litePipe = new T.RenderPipeline(
    renderer,
    Fn(() => vec4(liteAir.blend(uv(), lite.getTextureNode().rgb), 1))(),
  );
  let prev = "",
    lastTone = -1;
  const aim = V(),
    forward = V(),
    tail = V();
  function draw(p, car, atm, mode, t, dt, play, low, ox, os, which, lights) {
    const signature = [
      mode.route,
      play,
      ox,
      os,
      which,
      mode.car,
      camera.aspect,
    ].join();
    if (!play || !hdr || (low && !mode.volumetric && !mode.clouds)) {
      prev = "";
      renderer.render(scene, camera);
      return;
    }
    camera.coordinateSystem = renderer.coordinateSystem;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    camera.getWorldDirection(forward);
    if (low || (mode.mobile && mode.quality === "Auto")) {
      prev = "";
      liteAir.update(renderer, p, atm, mode, t, ox, os, lights);
      litePipe.render();
      return;
    }
    air.update(renderer, p, atm, mode, t, ox, os, lights);
    clock.value = t;
    aspect.value = camera.aspect;
    blur.value =
      prev === signature &&
      mode.blur &&
      Math.abs(p.v) > 5 &&
      dt > 0 &&
      dt < 0.08
        ? clamp(0.0045 / Math.max(dt, 0.009), 0.045, 0.42) *
          clamp((Math.abs(p.v) - 5) / 20)
        : 0;
    prev = signature;
    aim.subVectors(atm.sun.position, atm.sun.target.position).normalize();
    const facing = forward.dot(aim);
    aim.multiplyScalar(650).add(camera.position).project(camera);
    sun.value.set(0.5 + aim.x * 0.5, 0.5 - aim.y * 0.5);
    sunColor.value.copy(atm.sun.color);
    rays.value =
      mode.rays && facing > 0.22 && atm.sun.intensity > 1.25
        ? clamp((1.18 - Math.max(Math.abs(aim.x), Math.abs(aim.y))) * 4) * 0.69
        : 0;
    tail
      .set(0, 0.45, 2.94)
      .applyQuaternion(car.root.quaternion)
      .add(car.root.position);
    const distance = tail.distanceTo(camera.position);
    const visible = forward.dot(aim.subVectors(tail, camera.position)) > 0.1;
    tail.project(camera);
    haze.value.set(0.5 + 0.5 * tail.x, 0.5 - 0.5 * tail.y);
    width.value = clamp(0.9 / distance, 0.025, 0.23);
    heat.value =
      mode.heat && visible && distance > 1.2 && mode.weather === "Clear"
        ? 0.001 + 0.0028 * clamp(p.rpm / 6700)
        : 0;
    if (renderer.toneMapping !== lastTone) {
      pipe.needsUpdate = true;
      lastTone = renderer.toneMapping;
    }
    pipe.render();
  }
  return draw;
}
