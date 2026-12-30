import { clamp, type Road, type Driver, type defaults } from "./drive.ts";
import { trafficHulls, playerHulls, type Body } from "./contact.ts";

// Both 10 second windows end with amber and a full junction clearance.
export function signalAt(t: number, cross: boolean) {
  const phase = (t + (cross ? 10 : 0)) % 20;
  return phase < 6.6 ? "green" : phase < 8.6 ? "amber" : "red";
}
export function controller() {
  return {
    targetLane: 0,
    indicator: 0,
    wait: 0,
    hold: 0,
    goal: 0,
    emergency: false,
    decision: 0,
  };
}
type Pilot = Body &
  ReturnType<typeof controller> & {
    id: number;
    cross: boolean;
    d: number;
    base: number;
    lane: number;
    pace: number;
    ghost: boolean;
    reaction: number;
  };
const u = (q: Pilot) => (q.cross ? q.x : q.s);
const laneAt = (road: Road, q: Pilot, b: Body) =>
  q.cross ? q.base - b.s : b.x - (road.city ? q.base : road.x(b.s));
const project = (a: Body, angle: number) =>
  a.v * Math.cos(a.yaw - angle) - a.side * Math.sin(a.yaw - angle);
export function decide(
  q: Pilot,
  cars: Pilot[],
  p: Driver,
  road: Road,
  o: typeof defaults,
  t: number,
) {
  const h = trafficHulls[q.id],
    heavy = q.id === 7 || q.id === 8;
  const bad = o.weather === "Storm" || o.weather === "Snow",
    rain = bad || o.weather === "Rain",
    caution = rain ? 1.32 : 1;
  const pos = u(q),
    direction =
      (q.cross ? Math.PI / 2 : road.yaw(pos)) + (q.d < 0 ? Math.PI : 0);
  const v = Math.max(0, q.v),
    desired =
      (o.trafficSpeed / 3.6) *
      q.pace *
      (road.city ? 0.58 : 1) *
      (bad ? 0.7 : rain ? 0.86 : 1) *
      (heavy ? 0.8 : 1);
  const own = laneAt(road, q, q),
    outside = -q.d * 6.16,
    inside = -q.d * 2.16;
  const other =
    Math.abs(q.wait > 0 ? q.lane : q.targetLane) > 4 ? inside : outside;
  let goal = desired,
    blocked = false,
    safe = true;
  q.emergency = false;
  const brake = heavy ? 5.3 : 6.6;
  function follow(room: number, speed: number) {
    speed = Math.max(0, speed);
    if (speed < 0.3) {
      // Stop on the target instead of easing forward indefinitely in a queue.
      const margin = Math.max(0, room - 1.65 - 0.15 * v);
      const limit = Math.sqrt((2 * brake * margin) / caution);
      goal = Math.min(goal, margin < 0.12 ? 0 : limit);
      if (v * v > 2 * brake * Math.max(0.1, room - 1)) q.emergency = true;
      return;
    }
    const limit = Math.min(
      Math.sqrt(
        Math.max(0, speed * speed + (2 * brake * (room - 1.3)) / caution),
      ),
      speed + Math.max(0, room - 1.6) * 0.82,
      Math.max(0, speed + (room - 1.5 - 0.95 * v * caution) * 0.55),
    );
    if (v > speed + 1 && (v - speed) ** 2 > 2 * brake * Math.max(0.1, room - 1))
      q.emergency = true;
    goal = Math.min(goal, limit);
  }
  function check(a: Body, isPlayer: boolean) {
    const gap = ((q.cross ? a.x : a.s) - pos) * q.d;
    if (gap > 165 || gap < -125) return;
    const b = isPlayer ? playerHulls[o.car] : trafficHulls[(a as Pilot).id];
    const angle = a.yaw - direction,
      cs = Math.abs(Math.cos(angle)),
      sn = Math.abs(Math.sin(angle));
    const width = h.halfWidth + cs * b.halfWidth + sn * b.halfLength + 0.27;
    const clearance = h.halfLength + cs * b.halfLength + sn * b.halfWidth;
    const lateral = laneAt(road, q, a),
      speed = project(a, direction);
    const planned = isPlayer ? lateral : (a as Pilot).targetLane;
    const near = (lane: number) =>
      Math.min(Math.abs(lane - lateral), Math.abs(lane - planned)) < width;
    if (
      near(other) &&
      Math.abs(gap) - clearance <
        (gap < 0
          ? Math.max(10, speed * 0.72 + (speed - v) * 2.7)
          : Math.max(10, v * 0.74 + (v - speed) * 2.2))
    )
      safe = false;
    if (gap <= 0) return;
    const time = clamp((gap - clearance) / Math.max(1, v - speed), 0, 1.45);
    const future =
      lateral + q.d * time * (a.v * Math.sin(angle) + a.side * Math.cos(angle));
    const closing = isPlayer && Math.abs(future - own) < width && time < 1.45;
    if (!(near(own) || near(q.targetLane) || closing)) return;
    if (gap - clearance < Math.max(30, v * 2.3) && speed + 1.6 < desired)
      blocked = true;
    follow(gap - clearance, speed);
  }
  for (const a of cars) {
    if (a === q) continue;
    if (q.cross === a.cross) {
      if (q.base === a.base) check(a, false);
    } else {
      // Only wait for cross traffic already entering or clearing our path.
      const gap = (a.base - pos) * q.d,
        dist = (q.base - u(a)) * a.d;
      if (gap > 0 && gap < 55 && Math.abs(dist) < 12 && (dist < 8 || a.v > 3))
        follow(gap - 10 - h.halfLength, 0);
    }
  }
  if (o.collisions && !q.ghost) {
    check(p, true);
    // Project a red-light runner through the crossing, even with a green light.
    if (road.city && Math.abs(Math.sin(p.yaw - direction)) > 0.55) {
      const gap = ((q.cross ? p.x : p.s) - pos) * q.d,
        offset = laneAt(road, q, p) - own;
      const vel =
        q.d *
        (p.v * Math.sin(p.yaw - direction) +
          p.side * Math.cos(p.yaw - direction));
      if (
        gap > 0 &&
        gap < 67 &&
        Math.abs(vel) > 1 &&
        -offset / vel > 0 &&
        -offset / vel < 2.7 &&
        Math.abs(gap - v * (-offset / vel)) < 13
      )
        follow(gap - 4 - h.halfLength, 0);
    }
  }
  if (road.city) {
    const next = q.d * Math.ceil((pos * q.d) / 112) * 112,
      stop = (next - pos) * q.d - 10 - h.halfLength;
    const phase = signalAt(t, q.cross);
    if (
      stop >= 0 &&
      stop < 80 &&
      (phase === "red" ||
        (phase === "amber" && stop > v * 0.18 + (v * v) / (2 * brake)))
    )
      follow(stop, 0);
  } else {
    const curve = Math.abs(road.yaw(pos + q.d * 23) - road.yaw(pos)) / 23;
    goal = Math.min(
      goal,
      Math.sqrt((heavy ? 3.8 : 5.5) / Math.max(0.0001, curve)),
    );
    // Cancel an announced pass if a faster vehicle enters the blind spot
    // during the indication period, before lateral motion starts.
    if (q.wait > 0 && (!safe || !o.passing)) {
      q.targetLane = q.lane;
      q.indicator = 0;
      q.wait = 0;
      q.hold = 2;
    }
    if (
      o.passing &&
      !heavy &&
      !q.reaction &&
      q.hold <= 0 &&
      safe &&
      Math.abs(own - q.targetLane) < 0.65 &&
      (blocked || (Math.abs(q.targetLane) < 4 && !blocked))
    ) {
      q.targetLane = other;
      q.indicator = Math.sign((other - own) * q.d);
      q.wait = 0.58;
      q.hold = 6;
    }
  }
  q.goal = goal;
}
export function movePilot(q: Pilot, road: Road, dt: number) {
  q.hold = Math.max(0, q.hold - dt);
  q.wait = Math.max(0, q.wait - dt);
  if (!q.wait) {
    q.lane += clamp((q.targetLane - q.lane) * 2.1, -1.92, 1.92) * dt;
    if (Math.abs(q.lane - q.targetLane) < 0.14) q.indicator = 0;
  }
  const pos = u(q),
    axis = q.cross ? Math.PI / 2 : road.yaw(pos),
    target = axis + (q.d < 0 ? Math.PI : 0);
  const err = laneAt(road, q, q) - q.lane;
  const angle = q.yaw - target;
  q.reaction = Math.max(0, q.reaction - dt);
  const control = 1 - clamp(q.reaction / 0.45),
    turn = q.spin * dt,
    c = Math.cos(turn),
    s = Math.sin(turn);
  const speed = q.v * c + q.side * s;
  q.side = q.side * c - q.v * s;
  q.v = speed;
  const correction = clamp(-err * q.d * 0.31, -0.29, 0.29);
  q.yaw +=
    (q.spin -
      control *
        5.2 *
        Math.atan2(
          Math.sin(angle - correction),
          Math.cos(angle - correction),
        )) *
    dt;
  q.spin *= Math.exp(-3 * dt);
  q.side +=
    (control * clamp(-err * q.d * 2.5, -9, 9) - q.side * (1.9 + 3 * control)) *
    dt;
  const goal = q.reaction > 0 ? Math.min(q.goal, Math.max(0, q.v - 3)) : q.goal;
  const heavy = q.id === 7 || q.id === 8;
  q.v += clamp(
    goal - q.v,
    -(q.emergency ? 11 : heavy ? 6 : 8) * dt,
    (heavy ? 2.2 : 3.8) * dt,
  );
  q.x += dt * (Math.sin(q.yaw) * q.v + Math.cos(q.yaw) * q.side);
  q.s += dt * (Math.cos(q.yaw) * q.v - Math.sin(q.yaw) * q.side);
}
