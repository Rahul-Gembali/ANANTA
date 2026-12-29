import { T, clean } from "./mesh";
import {
  clamp,
  impact,
  nearest,
  rand,
  Road,
  type Driver,
  type defaults,
} from "./drive.ts";
import { vehicleLevels, fleetCar } from "./fleetModels";
import { playerHulls, trafficHulls, resolve } from "./contact.ts";

// @traffic/lanes — velocities are local to each car. The lane controller
// returns displaced cars gradually, leaving contact impulses free to move them.
export function traffic(scene: T.Scene) {
  const fleet: ReturnType<typeof spawn>[] = [];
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
    for (const q of fleet) clean(q.obj);
    fleet.length = 0;
  }
  function spawn(i: number, road: Road, p: Driver) {
    const d = i % 2 === 0 ? 1 : -1,
      cross = road.city && i % 4 >= 2;
    const id =
      road.city && i % 7 === 3
        ? 6
        : [2, 5, 1, 3, 0, 4, 5, 2, 3, 1, 4, 0][i % 12];
    const lane = -d * (i % 4 >= 2 ? 6.32 : 2.16);
    const obj = fleetCar(id);
    const q = {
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
    }
    q.x = q.cross ? u : (road.city ? q.base : road.x(u)) + q.lane;
    q.s = q.cross ? q.base - q.lane : u;
    q.yaw = (q.cross ? Math.PI / 2 : road.yaw(u)) + (q.d < 0 ? Math.PI : 0);
    q.v = road.city ? 8 : 16;
    q.side = q.spin = q.reaction = 0;
    q.ghost = false;
  }
  const contact = { x: 0, z: 0, deltaV: 0, scrape: 0 };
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
      let goal = (o.trafficSpeed / 3.6) * q.pace * (road.city ? 0.58 : 1);
      const axis = q.cross ? Math.PI / 2 : road.yaw(u);
      const centerline = road.city ? q.base : road.x(u);
      const err = (q.cross ? q.base - q.s : q.x - centerline) - q.lane;
      const target = axis + (q.d < 0 ? Math.PI : 0);
      const angle = q.yaw - target;
      // Let a struck car coast briefly before its lane controller steers back.
      q.reaction = Math.max(0, q.reaction - dt);
      const control = 1 - clamp(q.reaction / 0.45);
      const turn = q.spin * dt,
        c = Math.cos(turn),
        s = Math.sin(turn);
      const speed = q.v * c + q.side * s;
      q.side = q.side * c - q.v * s;
      q.v = speed;
      q.yaw +=
        (q.spin - control * 4 * Math.atan2(Math.sin(angle), Math.cos(angle))) *
        dt;
      q.spin *= Math.exp(-3 * dt);
      q.side +=
        (control * clamp(-err * q.d * 5, -12, 12) -
          q.side * (1.9 + 2.9 * control)) *
        dt;
      for (const a of fleet)
        if (
          a !== q &&
          a.cross === q.cross &&
          a.lane === q.lane &&
          a.base === q.base
        ) {
          const gap = ((a.cross ? a.x : a.s) - u) * q.d;
          if (gap > 0 && gap < 38)
            goal = Math.min(goal, Math.max(0, a.v + (gap - 13) * 0.8));
        }
      if (road.city) {
        const stop = (nearest(u) - u) * q.d;
        if (stop > 11.5 && stop < 39 && t % 16 < 8 === q.cross)
          goal = Math.min(goal, (stop - 11.5) * 0.82);
      }
      const gap = ((q.cross ? p.x : p.s) - u) * q.d;
      const lateral = q.cross
        ? q.base - p.s
        : p.x - (road.city ? q.base : road.x(p.s));
      if (
        o.collisions &&
        !q.ghost &&
        Math.abs(lateral - q.lane) < 1.95 &&
        gap > 0 &&
        gap < 52
      ) {
        const leader = Math.max(0, p.v * Math.cos(p.yaw - target));
        goal = Math.min(
          goal,
          Math.max(0, leader + (gap - 9) * 0.8),
          Math.sqrt(Math.max(0, leader ** 2 + 16 * (gap - 6))),
        );
      }
      if (q.reaction > 0) goal = Math.min(goal, Math.max(0, q.v - 3));
      q.brake =
        q.reaction > 0 || goal < q.v - 0.8 ? 0.32 : Math.max(0, q.brake - dt);
      q.v += clamp(goal - q.v, -10 * dt, 3.8 * dt);
      q.x += dt * (Math.sin(q.yaw) * q.v + Math.cos(q.yaw) * q.side);
      q.s += dt * (Math.cos(q.yaw) * q.v - Math.sin(q.yaw) * q.side);
    }
    // Two passes for multi-car contacts. Damage feedback has its own timer.
    let strongest = 0,
      hx = 0,
      hz = 0,
      scrape = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < count; i++) {
        const q = fleet[i];
        for (let j = i + 1; j < count; j++) {
          const b = fleet[j];
          const closing = resolve(q, trafficHulls[q.id], b, trafficHulls[b.id]);
          if (closing > 4)
            q.reaction = b.reaction = clamp(closing * 0.023, 0.16, 0.8);
        }
        // Wait for an overlapping car to clear on re-enable. Never eject the player.
        if (!o.collisions || q.ghost) {
          q.ghost =
            resolve(
              p,
              playerHulls[o.car],
              q,
              trafficHulls[q.id],
              undefined,
              undefined,
              true,
            ) > 0;
          continue;
        }
        const hit = resolve(
          p,
          playerHulls[o.car],
          q,
          trafficHulls[q.id],
          road,
          contact,
        );
        if (hit > 1.25) {
          q.brake = 0.8;
          q.reaction = clamp(hit * 0.027, 0.15, 0.88);
          if (contact.scrape > 4)
            p.scrape = Math.max(p.scrape, clamp(contact.scrape / 22));
        }
        if (hit > 0 && contact.deltaV > strongest) {
          strongest = contact.deltaV;
          hx = contact.x;
          hz = contact.z;
          scrape = contact.scrape;
        }
      }
    }
    if (strongest > 1.25) impact(p, strongest, o.damage, hx, hz, scrape);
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
  function draw(road: Road, ox: number, os: number, lighting: boolean, p) {
    for (const list of groups.values()) for (const m of list) m.count = 0;
    for (const q of fleet) {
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
        q.id === 6
          ? 0
          : range > (q.tier === 2 ? 148 : 163)
            ? 2
            : range > (q.tier === 0 ? 68 : 59)
              ? 1
              : 0;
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
