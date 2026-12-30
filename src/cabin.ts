import { batch } from "./packing";
import { T, V, metal, basic, place, box } from "./mesh";

// All lengths in camera space are fractions of the viewport height at depth 1.
// Project the dial through the same layout as the wheel, at native HUD resolution.
export function seat(aspect: number, view: number) {
  const r = Math.min(aspect < 1 ? 0.15 : 0.225, aspect * 0.321);
  const x = view === 1 ? 0.5 : Math.min(0.768, 1 - r / aspect - 0.012);
  const y = aspect < 0.85 ? 0.682 : 0.693;
  return { x, y, r };
}
export function cockpit(scene: T.Scene, renderer: T.WebGPURenderer) {
  const root = new T.Group(),
    wheel = new T.Group(),
    mirror = new T.Group();
  mirror.name = "Rear mirror";
  root.name = "Driver cabin";
  root.visible = false;
  scene.add(root);
  root.add(wheel, mirror);
  const leather = metal(0x202632, 0.86, 0.05),
    rim = metal(0x11141b, 0.67, 0.09),
    chrome = metal(0xadb5c0, 0.28, 0.72);
  const black = basic(0x07090f),
    accent = basic(0xff682a),
    inlay = metal(0x6a4030, 0.4, 0.35);
  const dash = box(root, leather, 0, 0, -1.06, 1, 0.54, 0.1);
  const trim = box(root, inlay, 0, -0.329, -0.974, 1, 0.068, 0.055);
  const strip = box(root, chrome, 0, -0.283, -0.95, 1, 0.007, 0.012);
  const deck = box(root, rim, 0, -0.34, -0.735, 1, 0.168, 0.018);
  const sides = [-1, 1].map((sign) => {
    const pillar = box(root, rim, 0, 0.183, -1, 0.06, 1.12, 0.018);
    const vent = new T.Group();
    root.add(vent);
    box(vent, chrome, 0, 0, -0.01, 0.217, 0.091, 0.016);
    box(vent, black, 0, 0, 0, 0.21, 0.084, 0.012);
    for (let j = -2; j <= 2; j++)
      box(vent, leather, 0, j * 0.014, 0.008, 0.205, 0.006, 0.009);
    box(vent, chrome, 0, 0, 0.016, 0.041, 0.008, 0.009);
    batch(vent);
    return { sign, pillar, vent };
  });
  const hood = place(
    root,
    new T.CylinderGeometry(1, 1, 0.02, 40).rotateX(Math.PI / 2),
    black,
  );
  place(wheel, new T.TorusGeometry(1, 0.091, 10, 64), rim);
  place(wheel, new T.TorusGeometry(0.922, 0.012, 5, 64), inlay, 0, 0, 0.047);
  place(wheel, new T.TorusGeometry(1, 0.096, 10, 4, 0.102), accent).rotation.z =
    Math.PI / 2 - 0.051;
  for (const s of [-1, 1]) {
    box(
      wheel,
      leather,
      s * 0.601,
      -0.072,
      -0.01,
      0.72,
      0.234,
      0.097,
    ).rotation.z = 0.158 * s;
    box(wheel, chrome, s * 0.59, -0.16, 0.044, 0.681, 0.032, 0.019).rotation.z =
      0.158 * s;
    for (const j of [0, 1, 2])
      box(
        wheel,
        black,
        s * (0.51 + 0.09 * j),
        -0.046,
        0.053,
        0.063,
        0.078,
        0.019,
      );
  }
  box(wheel, chrome, 0, -0.59, -0.007, 0.21, 0.77, 0.055);
  box(wheel, black, 0, -0.59, 0.025, 0.139, 0.77, 0.015);
  place(
    wheel,
    new T.CylinderGeometry(0.361, 0.399, 0.214, 32),
    leather,
    0,
    -0.061,
    0,
  ).rotation.x = Math.PI / 2;
  for (const s of [-1, 1])
    box(
      wheel,
      chrome,
      s * 0.051,
      -0.042,
      0.111,
      0.027,
      0.246,
      0.009,
    ).rotation.z = s * 0.49;
  // The rear camera never sees the mirror, dashboard, weather overlay or car.
  const rear = new T.PerspectiveCamera(26, 4, 0.3, 790),
    target = new T.RenderTarget(384, 96);
  const plane = new T.PlaneGeometry(1, 0.25),
    uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 1 - uv.getX(i), 1 - uv.getY(i));
  box(mirror, rim, 0, 0, -0.022, 1.062, 0.31, 0.04);
  box(mirror, black, 0, 0, -0.006, 1.025, 0.278, 0.011);
  box(mirror, rim, 0, 0.373, -0.06, 0.07, 0.5, 0.055);
  place(mirror, plane, basic(0xffffff, { map: target.texture }));
  batch(wheel);
  batch(mirror);
  root.traverse((m) => {
    m.layers.set(1);
    m.userData.hero = true;
  });
  let last = -Infinity,
    stamp = "";
  const prior = V(),
    direction = V();
  function draw(
    cam: T.PerspectiveCamera,
    player,
    atm,
    mode,
    view,
    low,
    pos,
    t,
    steer,
  ) {
    const a = cam.aspect,
      f = 2 * Math.tan((cam.fov * Math.PI) / 360),
      { r, x, y } = seat(a, view);
    root.position.copy(cam.position);
    root.quaternion.copy(cam.quaternion);
    root.scale.set(0.104 * f, 0.104 * f, 0.104);
    for (const m of [dash, trim, strip, deck]) m.scale.x = a * 1.18;
    dash.position.y = -(y + 0.015 - 0.5) * 1.11 - 0.27;
    for (const { sign, pillar, vent } of sides) {
      pillar.position.x = sign * a * 0.486;
      pillar.scale.x = Math.min(0.095, a * 0.087);
      pillar.rotation.z = sign * Math.min(0.085, 0.077 * a);
      vent.visible = a > 1.15;
      vent.position.set(((x - 0.5) * a + sign * 0.421) * 0.91, -0.269, -0.921);
    }
    hood.position.set(
      (x - 0.5) * a * 0.87,
      -(y + r * 1.03 - 0.5) * 0.87,
      -0.87,
    );
    hood.scale.setScalar(1.09 * r * 0.87);
    wheel.position.set((x - 0.5) * a * 0.61, -(y + r - 0.5) * 0.61, -0.61);
    wheel.scale.setScalar(r * 0.61);
    wheel.rotation.z = -steer * 2.28;
    mirror.visible = mode.mirror;
    if (mode.mirror) {
      const size = Math.min(0.384, 0.335 * a);
      mirror.position.set(
        (a < 1.28 ? 0.279 : -0.061) * a * 0.81,
        (a < 1.28 ? 0.353 : 0.309) * 0.81,
        -0.81,
      );
      mirror.scale.setScalar(0.81 * size);
      const key = [mode.route, mode.weather, mode.solo, mode.time | 0].join();
      if (
        t < last ||
        t - last >= (low ? 0.1 : 0.05) ||
        stamp !== key ||
        pos.distanceToSquared(prior) > 64
      ) {
        direction.set(0, 0, 1).applyQuaternion(player.root.quaternion);
        rear.position.copy(pos).addScaledVector(direction, 1.79);
        rear.position.y += 1.27;
        rear.lookAt(
          direction.add(rear.position).addScaledVector(rear.up, -0.046),
        );
        const old = renderer.getRenderTarget(),
          visible = player.root.visible;
        try {
          player.root.visible = false;
          atm.follow(rear, pos);
          renderer.setRenderTarget(target);
          renderer.render(scene, rear);
          last = t;
          prior.copy(pos);
          stamp = key;
        } finally {
          renderer.setRenderTarget(old);
          player.root.visible = visible;
          atm.follow(cam, pos);
        }
      }
    } else last = -Infinity;
    root.visible = true;
  }
  return { root, draw };
}
