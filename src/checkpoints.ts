import { T, box, place, basic, canvas, tex } from "./mesh";
import { halfLane, stopDepth, stopHalf, type Challenge } from "./challenges.ts";
import type { Road, Driver } from "./drive.ts";

// Recycle two light gates. Their coordinates describe the very same lateral
// intervals and crossing planes as the scoring tests, even around a bend.
export function checkpoints(scene: T.Scene) {
  const root = new T.Group();
  root.name = "Challenge gates";
  root.visible = false;
  scene.add(root);
  const black = basic(0x101925, { toneMapped: false });
  function marker() {
    const frame = new T.Group();
    root.add(frame);
    const colour = basic(0x51efcf, { toneMapped: false, fog: false });
    const posts = [-1, 1].map((side) => {
      const post = new T.Group();
      frame.add(post);
      box(post, black, 0, 2.18, 0, 0.28, 4.36, 0.24);
      box(post, colour, 0, 2.17, 0.02, 0.168, 4.16, 0.268);
      for (let i = 0; i < 3; i++)
        box(post, black, 0, 0.42 + 0.44 * i, 0, 0.295, 0.19, 0.31).rotation.z =
          side * 0.32;
      box(post, colour, 0, 4.36, 0, 0.36, 0.11, 0.38);
      return post;
    });
    const bar = box(frame, colour, 0, 4.22, 0, 1, 0.135, 0.14);
    const foot = box(frame, colour, 0, 0.038, 0, 1, 0.032, 0.36);
    const label = canvas(512, 96, () => {}),
      map = tex(label);
    place(
      frame,
      new T.PlaneGeometry(4.14, 0.776),
      basic(0xffffff, {
        map,
        fog: false,
        toneMapped: false,
        side: T.DoubleSide,
      }),
      0,
      4.35,
      0.083,
    );
    // Keep a high-contrast pointer readable against the sun and in fog.
    const pointer = place(
      frame,
      new T.PlaneGeometry(1, 1),
      basic(0xffffff, {
        map: tex(
          canvas(128, 128, (c) => {
            c.lineJoin = "round";
            c.beginPath();
            c.moveTo(10, 23);
            c.lineTo(64, 49);
            c.lineTo(118, 23);
            c.lineTo(118, 60);
            c.lineTo(64, 104);
            c.lineTo(10, 60);
            c.closePath();
            c.strokeStyle = "#0b151e";
            c.lineWidth = 15;
            c.stroke();
            c.fillStyle = "white";
            c.fill();
          }),
        ),
        fog: false,
        alphaTest: 0.45,
        toneMapped: false,
        side: T.DoubleSide,
      }),
    );
    let prior = "";
    return (
      run: Challenge,
      index: number,
      road: Road,
      p: Driver,
      ox: number,
      os: number,
    ) => {
      const g = run.stage.gates[index];
      frame.visible = !!g && Math.abs(g.s - p.s) < 265;
      if (!frame.visible) return;
      const delivery = run.id === "tea",
        span = delivery ? stopHalf : halfLane;
      const s = g.s + (delivery ? stopDepth : 0);
      const a = Math.floor(s / 4) * 4,
        ratio = (s - a) / 4;
      const y = road.y(a) * (1 - ratio) + road.y(a + 4) * ratio;
      frame.position.set(road.x(s) + g.lane - ox, y, os - s);
      posts[0].position.x = -span;
      posts[1].position.x = span;
      foot.scale.x = bar.scale.x = 2 * span;
      const current = index === run.index;
      const tint = !current
        ? "#b6d2e8"
        : delivery
          ? "#52ffb6"
          : run.id === "rally"
            ? "#ffbf39"
            : "#3eeadb";
      colour.color.set(tint);
      pointer.visible = current;
      const size = Math.max(1, Math.abs(s - p.s) * 0.052);
      pointer.position.y = 5.05 + size * 0.42;
      pointer.scale.setScalar(size);
      (pointer.material as T.MeshBasicMaterial).color.copy(colour.color);
      const last =
        index === run.stage.gates.length - 1 &&
        run.stageIndex === run.course.stages.length - 1;
      const name = delivery
        ? "STOP  /  " + g.name.toUpperCase()
        : last
          ? "FINISH"
          : run.id === "rally"
            ? g.name.toUpperCase()
            : "GATE  " + String(index + 1).padStart(2, "0");
      const key = tint + name;
      if (prior === key) return;
      prior = key;
      const c = label.getContext("2d");
      c.fillStyle = "#0b151e";
      c.fillRect(0, 0, 512, 96);
      c.fillStyle = tint;
      c.fillRect(0, 89, 512, 7);
      for (const x of [4, 452])
        for (let j = 0; j < 4; j++)
          for (let k = 0; k < 3; k++)
            if ((j + k) % 2 === 0) c.fillRect(x + 18 * k, 8 + j * 18, 18, 18);
      c.font = "italic 900 49px sans-serif";
      c.textAlign = "center";
      c.fillStyle = "#fff";
      c.fillText(name, 256, 62, 367);
      map.needsUpdate = true;
    };
  }
  const gates = [marker(), marker()];
  // Sample both edges of the delivery pad on the road's 4 m grid.
  const pad = new T.PlaneGeometry(1, 1, 1, 6),
    position = pad.attributes.position;
  const zone = place(
    root,
    pad,
    basic(0x21f49a, {
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  let previous = "";
  root.traverse((obj) => {
    obj.layers.set(1);
    obj.userData.hero = true;
  });
  return (
    run: Challenge | null,
    road: Road,
    p: Driver,
    ox: number,
    os: number,
  ) => {
    root.visible = !!run && !run.finished && !!run.gate;
    if (!root.visible) return;
    gates.forEach((place, i) => place(run, run.index + i, road, p, ox, os));
    zone.visible = run.id === "tea" && Math.abs(run.gate.s - p.s) < 265;
    if (!zone.visible) return;
    const lo = run.gate.s - stopDepth,
      hi = run.gate.s + stopDepth;
    const key = [road.seed, lo, ox, os].join();
    if (key === previous) return;
    previous = key;
    for (let j = 0; j <= 6; j++) {
      const s = j === 0 ? lo : Math.min(hi, 4 * (Math.floor(lo / 4) + j));
      const a = 4 * Math.floor(s / 4),
        f = (s - a) / 4;
      const y = road.y(a) * (1 - f) + road.y(a + 4) * f + 0.042;
      for (let k = 0; k < 2; k++)
        position.setXYZ(
          2 * j + k,
          road.x(s) - ox + (2 * k - 1) * stopHalf,
          y,
          os - s,
        );
    }
    position.needsUpdate = true;
    pad.computeBoundingSphere();
  };
}
