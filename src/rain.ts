import { T, V } from "./mesh";
import {
  abs,
  cameraPosition,
  dot,
  float,
  Fn,
  fract,
  positionWorld,
  sin,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { random } from "./drive.ts";

// A small tileable height field. The channels give the depressions and two
// scales of fine surface detail. No downloads or per-frame texture uploads.
function hollows() {
  const n = 128,
    data = new Uint8Array(n * n * 4),
    rand = random(1637);
  function octave(k: number) {
    const grid = Array.from({ length: k * k }, () => rand());
    const read = (x, y) => grid[(y % k) * k + (x % k)];
    const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t);
    return (x, y) => {
      const u = (x * k) / n,
        v = (y * k) / n,
        i = Math.floor(u),
        j = Math.floor(v);
      return mix(
        mix(read(i, j), read(i + 1, j), u - i),
        mix(read(i, j + 1), read(i + 1, j + 1), u - i),
        v - j,
      );
    };
  }
  const layers = [4, 9, 19, 42, 77].map(octave);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [a, b, c, d, e] = layers.map((fn) => fn(x, y));
      data.set(
        [
          255 * (0.32 * a + 0.32 * b + 0.2 * c + 0.11 * d + 0.05 * e),
          255 * d,
          255 * e,
          255,
        ],
        4 * (y * n + x),
      );
    }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Reflect about a plane tangent to the road beside the car. Project using
// the last *captured* matrix, keeping the puddles anchored between captures.
export function wetRoad(
  scene: T.Scene,
  renderer: T.WebGPURenderer,
  roadMat: T.MeshStandardNodeMaterial,
  atm,
) {
  const target = new T.RenderTarget(1, 1);
  let initialized = false;
  const camera = new T.PerspectiveCamera(),
    normal = V(),
    dir = V(),
    offset = V();
  const last = V(),
    lastHeading = new T.Quaternion();
  const projection = uniform(new T.Matrix4()),
    origin = uniform(new T.Vector2());
  const time = uniform(0),
    rain = uniform(0),
    wet = uniform(0),
    strength = uniform(0);
  const field = hollows();
  const dryRoughness = roadMat.roughnessNode;
  const local = positionWorld.xz.add(origin);
  const noise = texture(field, local.div(vec2(11, 16)));
  const pool = noise.r.add(wet.mul(0.19)).smoothstep(0.555, 0.7);
  const rough = float(dryRoughness as any).mul(
    float(1).sub(pool.mul(wet).mul(0.8)),
  );
  const glint = Fn(() => {
    const delta = cameraPosition.sub(positionWorld);
    const distance = delta.length();
    const near = distance.smoothstep(4, 15).oneMinus();
    const ripple = vec2(0).toVar();
    const ring = float(0).toVar();
    // Two overlapping, staggered sets of impacts, fading before cell edges.
    for (const stride of [2, 3]) {
      const p = local.mul(stride);
      const key = dot(p.floor().mod(96 * stride), vec2(12.71, 41.35));
      const rnd = fract(sin(key).mul(1836.42));
      const age = fract(rnd.add(time.mul(stride === 2 ? 1.38 : 1.83)));
      const r = p
        .fract()
        .sub(0.5)
        .add(
          fract(vec2(rnd.mul(7), rnd.mul(13)))
            .sub(0.5)
            .mul(0.36),
        );
      const d = r.length().max(0.001);
      const wave = d.sub(age.mul(0.232));
      const amp = age
        .oneMinus()
        .mul(near)
        .mul(rain)
        .mul(abs(wave).smoothstep(0.004, 0.039).oneMinus());
      ripple.addAssign(
        r
          .div(d)
          .mul(amp)
          .mul(sin(wave.mul(74))),
      );
      ring.addAssign(amp);
    }
    const clip = projection.mul(vec4(positionWorld, 1));
    const ndc = clip.xy.div(clip.w.max(0.001));
    const edge = abs(ndc.x)
      .max(abs(ndc.y))
      .smoothstep(0.89, 1)
      .oneMinus()
      .mul(clip.w.smoothstep(0, 0.5));
    const slope = noise.gb.sub(0.5).mul(0.034).add(ripple.mul(0.041));
    const uv = ndc
      .mul(vec2(0.5, -0.5))
      .add(0.5)
      .add(slope.mul(vec2(0.26, 1)));
    const smear = vec2(0, pool.oneMinus().mul(0.018).add(0.003));
    const reflected = texture(target.texture, uv)
      .rgb.mul(0.5)
      .add(texture(target.texture, uv.add(smear)).rgb.mul(0.25))
      .add(texture(target.texture, uv.sub(smear)).rgb.mul(0.25));
    const glancing = delta.y.abs().div(distance.max(0.01)).clamp().oneMinus();
    const sheen = pool.mul(0.64).add(0.16).mul(glancing.mul(0.63).add(0.37));
    return reflected
      .mul(sheen)
      .mul(wet)
      .mul(strength)
      .mul(edge)
      .add(vec3(0.076, 0.11, 0.155).mul(ring).mul(pool.mul(0.83).add(0.17)));
  })();
  let previous = -Infinity,
    stamp = "",
    active = false;
  return (
    cam: T.PerspectiveCamera,
    pos: T.Vector3,
    road,
    s,
    ox,
    os,
    t,
    o,
    low,
    garage,
  ) => {
    rain.value =
      o.weather === "Rain" || o.weather === "Storm"
        ? o.weatherIntensity * 0.01
        : 0;
    wet.value = Math.max(o.wetness * 0.01, rain.value);
    const enabled = wet.value > 0;
    if (active !== enabled) {
      active = enabled;
      roadMat.roughnessNode = enabled ? rough : dryRoughness;
      roadMat.emissiveNode = enabled ? glint : null;
      roadMat.needsUpdate = true;
    }
    if (!enabled) {
      previous = -Infinity;
      return;
    }
    // The repeat periods divide these offsets exactly. Keep UVs close to
    // zero when the driving origin is rebased on a long trip.
    origin.value.set(ox % 1056, -os % 96);
    time.value = t;
    strength.value = o.roadMirror ? 1 : 0;
    if (!o.roadMirror) {
      // Bind a valid sampler even when starting with mirrors disabled.
      if (!initialized) {
        renderer.initRenderTarget(target);
        initialized = true;
      }
      previous = -Infinity;
      return;
    }
    const lite = low || (o.mobile && o.quality === "Auto");
    const side = lite
      ? 320
      : o.quality === "Ultra"
        ? 896
        : o.quality === "High"
          ? 672
          : 480;
    const w = Math.round(side * Math.min(1, cam.aspect)),
      h = Math.round(side / Math.max(1, cam.aspect));
    const key = [
      w,
      h,
      ox,
      os,
      road.id,
      o.solo,
      o.weather,
      o.car,
      garage,
    ].join();
    const now = performance.now();
    if (
      !garage &&
      stamp === key &&
      now - previous < (lite ? 96 : 42) &&
      cam.position.distanceToSquared(last) < 0.65 &&
      cam.quaternion.angleTo(lastHeading) < 0.026
    )
      return;
    stamp = key;
    previous = now;
    last.copy(cam.position);
    lastHeading.copy(cam.quaternion);
    target.setSize(w, h);
    camera.copy(cam);
    camera.layers.set(0);
    normal.set(0, 1, garage ? 0 : Math.tan(road.pitch(s))).normalize();
    camera.position.addScaledVector(
      normal,
      -2 * normal.dot(offset.subVectors(cam.position, pos)),
    );
    camera.up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(normal);
    cam.getWorldDirection(dir).reflect(normal);
    camera.lookAt(dir.add(camera.position));
    if (cam.view?.enabled)
      camera.setViewOffset(
        cam.view.fullWidth,
        cam.view.fullHeight,
        -cam.view.offsetX,
        cam.view.offsetY,
        cam.view.width,
        cam.view.height,
      );
    camera.updateMatrixWorld();
    const old = renderer.getRenderTarget();
    roadMat.visible = false;
    try {
      atm.follow(camera, pos);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      initialized = true;
      projection.value.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
    } finally {
      renderer.setRenderTarget(old);
      roadMat.visible = true;
      atm.follow(cam, pos);
    }
  };
}
