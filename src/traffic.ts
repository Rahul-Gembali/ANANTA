import { controller, decide, movePilot } from "./pilot.ts";
import { trafficHulls } from "./contact.ts";
import { T, clean } from "./mesh";
import {
  clamp,
  nearest,
  rand,
  Road,
  type Driver,
  type defaults,
} from "./drive.ts";
import { vehicleLevels, fleetCar } from "./fleetModels";
import { contacts } from "./contacts.ts";

// @traffic/lanes — velocities are local to each car. The lane controller
// returns displaced cars gradually, leaving contact impulses free to move them.
export function traffic(scene: T.Scene) {
  const fleet: ReturnType<typeof spawn>[] = [];
  const blink = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0xffad20, toneMapped: false }),
    60,
  );
  blink.count = 0;
  blink.visible = false;
  blink.boundingSphere = new T.Sphere(new T.Vector3(), 0);
  scene.add(blink);
  const groups = new Map<number, T.InstancedMesh[]>();
  const transform = new T.Matrix4();
  // Fleet physics stays per vehicle. A bounded local pool groups draw calls
  // by model, including colour variants, rear lights and contact patches.
  function reset() {
    for (const list of groups.values())
      for (const m of list) {
        m.removeFromParent();
        if (m.name === "head" || m.name === "tail")
          (m.material as T.Material).dispose();
        m.dispose();
      }
    groups.clear();
    blink.count = 0;
    blink.visible = false;
    for (const q of fleet) clean(q.obj);
    fleet.length = 0;
  }
  function spawn(i: number, road: Road, p: Driver) {
    const d = i % 2 === 0 ? 1 : -1,
      cross = road.city && i % 4 >= 2;
    const id =
      road.city && i % 7 === 3
        ? 6
        : [2, 5, 8, 9, 0, 4, 1, 7, 3, 1, 9, 0, 5, 3, 7, 2][i % 16];
    const lane = -d * (i % 4 >= 2 ? 6.16 : 2.16);
    const obj = fleetCar(id);
    const q = {
      ...controller(),
      obj,
      id,
      tier: 0,
      tint: new T.Color(
        ["#ffffff", "#ffbb95", "#afcfff", "#d7f2c5", "#ebbbc6"][
          Math.floor(i / 5) % 5
        ],
      ),
      d,
      head: obj.getObjectByName("head") as T.Mesh<
        T.BufferGeometry,
        T.MeshBasicMaterial
      >,
      tail: obj.getObjectByName("tail") as T.Mesh<
        T.BufferGeometry,
        T.MeshBasicMaterial
      >,
      brake: 0,
      ghost: false,
      reaction: 0,
      cross,
      lane,
      x: 0,
      s: 0,
      yaw: 0,
      side: 0,
      v: 8,
      spin: 0,
      base: 0,
      pace: 0.67 + rand(i + 93) * 0.5,
    };
    const center = cross ? p.x : p.s;
    const dist = 24 + 17 * (i % 2) + Math.floor(i / 2) * 32;
    relocate(q, p, road, i, center + (dist < 293 ? dist : -(dist - 252)));
    return q;
  }
  function relocate(q, p, road: Road, i, u) {
    if (road.city) {
      const axis = q.cross ? p.s : p.x;
      q.base = clamp(
        nearest(axis) + 112 * [0, 1, -1][Math.floor(i / 4) % 3],
        -336,
        336,
      );
      if (Math.abs(u) > 336) u = ((u + 336 + 672) % 672) - 336;
      // Wrapping near a city corner can otherwise materialise a car inside
      // the player. Place that car on the far half of its own street.
      if (Math.abs(u - (q.cross ? p.x : p.s)) < 22) u += u > 0 ? -225 : 225;
    }
    Object.assign(q, controller());
    q.targetLane = q.lane = -q.d * (i % 4 >= 2 ? 6.16 : 2.16);
    for (let tries = 0; tries < 25; tries++) {
      q.x = q.cross ? u : (road.city ? q.base : road.x(u)) + q.lane;
      q.s = q.cross ? q.base - q.lane : u;
      if (
        (q.x - p.x) ** 2 + (q.s - p.s) ** 2 > 22 ** 2 &&
        !fleet.some(
          (a) => a !== q && (q.x - a.x) ** 2 + (q.s - a.s) ** 2 < 14 ** 2,
        )
      )
        break;
      u += q.d * 19;
      if (road.city && Math.abs(u) > 336) u = -q.d * 322;
      if (!road.city && Math.abs(u - p.s) > 345) u = p.s - q.d * 310;
    }
    q.yaw = (q.cross ? Math.PI / 2 : road.yaw(u)) + (q.d < 0 ? Math.PI : 0);
    q.v = road.city ? 5 : 14;
    q.side = q.spin = q.reaction = 0;
    q.ghost = false;
    q.brake = 0;
  }

  function step(
    p: Driver,
    road: Road,
    o: typeof defaults,
    dt: number,
    t: number,
  ) {
    const count = o.solo ? 0 : o.traffic * 3;
    while (fleet.length > count) clean(fleet.pop().obj);
    while (fleet.length < count) fleet.push(spawn(fleet.length, road, p));
    for (let i = 0; i < count; i++) {
      const q = fleet[i],
        center = q.cross ? p.x : p.s;
      let u = q.cross ? q.x : q.s;
      if (Math.abs(u - center) > 350 || (road.city && Math.abs(u) > 342)) {
        // Recycle behind or ahead of the player, never on top of the player.
        let distance = 215 + ((i * 31) % 104);
        const ahead = u - center < 0 ? 1 : -1;
        relocate(q, p, road, i, center + ahead * distance);
        u = q.cross ? q.x : q.s;
      }
      q.decision -= dt;
      if (q.decision <= 0) {
        decide(q, fleet, p, road, o, t);
        q.decision = q.emergency ? 0.025 : 0.085 + (i % 5) * 0.003;
      }
      q.brake =
        q.reaction > 0 || q.goal < q.v - 0.8 || q.goal < 0.18
          ? 0.32
          : Math.max(0, q.brake - dt);
      movePilot(q, road, dt);
    }
    contacts(p, fleet, road, o);
  }
  function pool(id, obj, tier) {
    const key = id + 10 * tier;
    if (!groups.has(key)) {
      const list: T.InstancedMesh[] = [];
      for (const part of obj.children as T.Mesh[]) {
        part.updateMatrix();
        const material =
          part.name === "tail" || part.name === "head"
            ? new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false })
            : part.material;
        const m = new T.InstancedMesh(
          part.name === "coachwork" ? vehicleLevels[tier][id] : part.geometry,
          material,
          30,
        );
        m.castShadow = false;
        m.receiveShadow = part.receiveShadow;
        m.name = part.name;
        m.count = 0;
        list.push(m);
        scene.add(m);
      }
      groups.set(key, list);
    }
    return groups.get(key);
  }
  function draw(
    road: Road,
    ox: number,
    os: number,
    lighting: boolean,
    p,
    t = 0,
    poses = null,
  ) {
    blink.count = 0;
    for (const list of groups.values()) for (const m of list) m.count = 0;
    for (let idx = 0; idx < fleet.length; idx++) {
      if (poses && !poses[idx]) continue;
      const q = poses ? { ...fleet[idx], ...poses[idx] } : fleet[idx];
      if (q.head) {
        q.head.visible = lighting;
        q.head.material.color.set(0xfffeed);
        q.tail.material.color.set(
          q.brake > 0 ? 0xff4223 : lighting ? 0xff170c : 0xb71b18,
        );
      }
      q.obj.position.set(q.x - ox, road.y(q.s), os - q.s);
      q.obj.rotation.set(road.pitch(q.s) * Math.cos(q.yaw), -q.yaw, 0, "YXZ");
      q.obj.updateMatrix();
      const range = Math.hypot(q.x - p.x, q.s - p.s);
      q.tier =
        q.id >= 6
          ? 0
          : range > (q.tier === 2 ? 148 : 163)
            ? 2
            : range > (q.tier === 0 ? 68 : 59)
              ? 1
              : 0;
      if (q.indicator && t % 0.76 < 0.4) {
        const h = trafficHulls[q.id];
        for (const s of [-1, 1]) {
          transform.makeScale(0.156, 0.092, 0.105);
          transform.setPosition(
            q.indicator * (h.halfWidth - 0.095),
            q.id === 9 ? 0.9 : 0.785,
            s * (h.halfLength + 0.055),
          );
          blink.setMatrixAt(blink.count++, transform.premultiply(q.obj.matrix));
        }
      }
      const list = pool(q.id, q.obj, q.tier);
      for (let i = 0; i < list.length; i++) {
        const m = list[i],
          part = q.obj.children[i] as T.Mesh;
        if (!part.visible) continue;
        part.updateMatrix();
        m.setMatrixAt(
          m.count,
          transform.multiplyMatrices(q.obj.matrix, part.matrix),
        );
        if (m.name === "coachwork") m.setColorAt(m.count, q.tint);
        else if (m.name)
          m.setColorAt(m.count, (part.material as T.MeshBasicMaterial).color);
        m.count++;
      }
    }
    blink.visible = blink.count > 0;
    if (blink.visible) {
      blink.instanceMatrix.needsUpdate = true;
      blink.computeBoundingSphere();
    }
    for (const list of groups.values())
      for (const m of list) {
        m.visible = m.count > 0;
        if (!m.visible) {
          m.boundingSphere ??= new T.Sphere();
          m.boundingSphere.makeEmpty();
          continue;
        }
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        m.computeBoundingSphere();
        m.frustumCulled = true;
      }
  }
  return { reset, step, draw, fleet };
}
