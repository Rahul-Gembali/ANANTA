// Axles are measured from the mesh origin. Positive local x is right, positive
// longitudinal distance is forward. Linear speeds are in metres per second.
import type { Driver, Road, defaults } from "./drive.ts";

export const chassis = [
  // front and rear axle offsets, half track, radius, CG height, static front
  // weight, front drive share, spring frequency, roll coupling, shift time, agility
  [1.257, 1.548, 0.908, 0.388, 0.49, 0.52, 0.34, 13, 0.24, 0.155, 0.96],
  [1.435, 1.435, 0.943, 0.368, 0.45, 0.49, 0.15, 16, 0.32, 0.105, 1.08],
  [1.435, 1.435, 0.943, 0.368, 0.65, 0.56, 0.52, 10.5, 0.16, 0.23, 0.88],
  [1.18, 1.38, 0.8, 0.347, 0.39, 0.44, 0.22, 17, 0.36, 0.09, 1.12],
  [1.33, 1.53, 0.85, 0.366, 0.43, 0.48, 0.46, 15, 0.3, 0, 1.02],
].map(
  ([
    front,
    rear,
    track,
    radius,
    cg,
    bias,
    drive,
    spring,
    bar,
    shift,
    agility,
  ]) => ({
    front,
    rear,
    track,
    radius,
    cg,
    bias,
    drive,
    spring,
    bar,
    shift,
    agility,
    base: front + rear,
  }),
);
const sat = (x: number, l = 0, h = 1) => Math.min(h, Math.max(l, x));
const g = 9.81;

export function suspensionState() {
  return {
    ax: 0,
    ay: 0,
    grade: 0,
    bank: 0,
    crest: 0,
    reverseDelay: 0,
    braking: 0,
    wheelAngle: 0,
    absActive: 0,
    tcActive: 0,
    bendBrake: 0,
    limitAt: Infinity,
    bendLimit: Infinity,
    lane: 0,
    tracking: false,
    // Front left, front right, rear left, rear right.
    corners: Array.from({ length: 4 }, () => ({
      height: 0,
      velocity: 0,
      compression: 0,
      load: 0.25,
      road: 0,
      spin: 0,
      steer: 0,
      slip: 0,
      lock: 0,
      grip: 0,
      longitudinal: 0,
      lateral: 0,
      offset: 0,
    })),
  };
}

type Setup = (typeof chassis)[number];
function pavement(road: Road, s: number) {
  // Same four-metre spans as the rendered asphalt.
  const base = 4 * Math.floor(s / 4),
    a = road.y(base);
  return a + (road.y(base + 4) - a) * ((s - base) / 4);
}

// Sample the actual four contact patches. Separate chassis attitude from
// pavement slope so the springs don't compress on a constant grade.
export function sampleRoad(p: Driver, road: Road, c: Setup, dt: number) {
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw);
  const y = pavement(road, p.s);
  const slope = road.city
    ? 0
    : (pavement(road, p.s + 2) - pavement(road, p.s - 2)) * 0.25;
  p.grade = Math.atan(slope * cos);
  p.bank = -Math.atan(slope * sin);
  const curvature = road.city
    ? 0
    : (pavement(road, p.s + 8) + pavement(road, p.s - 8) - 2 * y) / 64;
  const normal = ((p.v * cos - p.side * sin) ** 2 * curvature) / g;
  p.crest += (sat(normal, -0.65, 0.6) - p.crest) * (1 - Math.exp(-dt * 18));
  for (let i = 0; i < 4; i++) {
    const w = p.corners[i],
      f = i < 2 ? c.front : -c.rear,
      x = i % 2 ? c.track : -c.track;
    const ds = f * cos - x * sin,
      s = p.s + ds,
      X = p.x + x * cos + f * sin;
    // Shallow surface texture and small raised expansion joints. Spatial
    // coordinates keep both axles on the same profile at every render rate.
    const travel = road.city && Math.abs(sin) > Math.abs(cos) ? X : s;
    const spacing = road.city ? 112 : 80;
    const seam = travel - spacing * Math.round(travel / spacing);
    const texture =
      0.0026 * Math.sin(s * 0.68 + X * 0.33 + road.seed) +
      0.0015 * Math.sin(X * 1.3 - s * 0.92);
    const bump = Math.max(0, 1 - Math.abs(seam) / 0.58);
    w.offset = pavement(road, s) - y - ds * slope;
    w.road =
      w.offset +
      (texture + bump * bump * 0.008) * sat(Math.hypot(p.v, p.side) / 3);
  }
}

// Normal loads are fractions of total vehicle weight. Anti-roll bars transfer
// load between the paired struts. Bump stops stiffen near the ends of travel.
export function suspend(
  p: Driver,
  c: Setup,
  dt: number,
  ax: number,
  ay: number,
) {
  const response = 1 - Math.exp(-dt * 16);
  p.ax += (sat(ax, -18, 16) - p.ax) * response;
  p.ay += (sat(ay, -19, 19) - p.ay) * response;
  const transfer = (p.ax * c.cg) / (g * c.base);
  const roll = (p.ay * c.cg) / (g * 2 * c.track);
  const k = c.spring * c.spring;
  const total = 1 + p.crest;
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const w = p.corners[i],
      mate = p.corners[i ^ 1],
      front = i < 2,
      side = i % 2 ? 1 : -1;
    const rest = front ? c.bias : 1 - c.bias;
    const axle = sat(
      rest * total + (front ? -transfer : transfer),
      0.09 * total,
      0.91 * total,
    );
    const target = Math.max(0.012, axle / 2 - side * roll * rest);
    const compression = w.road - w.height;
    const bar = (compression - (mate.road - mate.height)) * c.bar;
    const stop =
      Math.sign(compression) * Math.max(0, Math.abs(compression) - 0.066) * 3.8;
    const damping = c.spring * (w.velocity > 0 ? 1.6 : 1.22);
    const springForce = k * (compression + bar + stop) - w.velocity * damping;
    w.velocity += dt * (springForce - g * ((target * 2) / rest - 1));
    const reaction = rest * 0.5 * (1 + springForce / g);
    w.load = Math.max(0.008, target * 0.69 + 0.31 * reaction);
    sum += w.load;
  }
  let front = 0,
    rear = 0,
    left = 0,
    right = 0;
  for (let i = 0; i < 4; i++) {
    const w = p.corners[i];
    w.load *= total / sum;
    w.height = sat(w.height + dt * w.velocity, -0.11, 0.11);
    w.compression = w.road - w.height;
    if (i < 2) front += w.height / 2;
    else rear += w.height / 2;
    if (i % 2) right += w.height / 2;
    else left += w.height / 2;
  }
  const heave = (front * c.rear + rear * c.front) / c.base;
  const pitch = (front - rear) / c.base,
    lean = (right - left) / (2 * c.track);
  // Contact impulses also excite the chassis, independent of drive forces.
  p.pitchRate +=
    dt * ((pitch - p.tilt) * k * 2.1 - p.pitchRate * 1.85 * c.spring);
  p.rollRate += dt * ((lean - p.roll) * k * 2.3 - p.rollRate * 1.95 * c.spring);
  p.travelRate +=
    dt * ((heave - p.travel) * k * 2.5 - p.travelRate * 1.9 * c.spring);
  p.tilt = sat(p.tilt + p.pitchRate * dt, -0.076, 0.076);
  p.roll = sat(p.roll + p.rollRate * dt, -0.09, 0.09);
  p.travel = sat(p.travel + p.travelRate * dt, -0.044, 0.044);
}

export function roadGrip(opts: typeof defaults, speed: number) {
  if (!opts.grip) return 1;
  const precipitation =
    (({ Rain: 0.23, Storm: 0.36, Snow: 0.41 }[opts.weather] || 0) *
      opts.weatherIntensity) /
    80;
  const wet = Math.max(opts.wetness * 0.0026, precipitation);
  return 1 - wet * (1 + 0.16 * sat((speed - 28) / 50));
}

// Each wheel spends one shared grip budget on accelerating, braking and
// cornering. Return forces divided by car mass, so the sum is acceleration.
export function tyres(
  p: Driver,
  c: Setup,
  opts: typeof defaults,
  dt: number,
  request: number,
  mu: number,
  hand: boolean,
  braking: boolean,
  steer: number,
  gas: number,
) {
  const speed = Math.abs(p.v);
  const abs = opts.abs !== false,
    tc = opts.tractionControl !== false;
  let total = 0,
    drive = 0,
    front = 0,
    rear = 0;
  for (let i = 0; i < 4; i++) {
    const w = p.corners[i],
      isFront = i < 2;
    const rest = (isFront ? c.bias : 1 - c.bias) * 0.5;
    // Tyre efficiency falls slightly when a single outside tyre is heavily loaded.
    w.grip = mu * w.load * sat(1 + 0.085 * (1 - w.load / rest), 0.85, 1.08);
    total += w.grip;
    if (isFront) front += w.grip;
    else rear += w.grip;
  }
  const split = braking ? sat(c.bias + 0.14, 0.55, 0.74) : c.drive;
  const transfer = braking ? (abs ? 0.92 : 0.07) : tc ? 0.86 : 0.06;
  p.absActive = Math.max(0, p.absActive - dt);
  p.tcActive = Math.max(0, p.tcActive - dt);
  let lateral = 0,
    moment = 0,
    spin = 0,
    lock = 0,
    reserve = 0;
  for (let i = 0; i < 4; i++) {
    const w = p.corners[i],
      isFront = i < 2,
      x = (i % 2 ? 1 : -1) * c.track;
    const f = isFront ? c.front : -c.rear;
    const axle = isFront ? front : rear;
    const nominal =
      (isFront ? split : 1 - split) * (0.3 + (0.4 * w.grip) / axle);
    const share = nominal + (w.grip / total - nominal) * transfer;
    const requested = request * share,
      ratio = Math.abs(requested) / w.grip;
    const excess = sat((ratio - 1) * 1.9);
    const locking =
      hand && !isFront ? 1 : braking ? excess * (abs ? 0.085 : 1) : 0;
    const spinning =
      hand && !isFront ? gas : braking ? 0 : excess * (tc ? 0.12 : 1);
    if (!hand && speed > 2 && braking && ratio > 1 && abs) p.absActive = 0.14;
    if (!hand && !braking && ratio > 1 && tc) p.tcActive = 0.14;
    w.lock += (locking - w.lock) * (1 - Math.exp(-dt * 26));
    w.slip += (spinning - w.slip) * (1 - Math.exp(-dt * 21));
    // ABS releases more pressure on a steered tyre so it can still turn.
    const cap =
      abs && braking && !hand
        ? w.grip * (0.982 - (isFront ? 0.17 : 0.07) * sat(Math.abs(steer) * 6))
        : w.grip;
    const fx = sat(requested, -cap, cap) * (1 - 0.23 * w.lock - 0.22 * w.slip);
    w.longitudinal = fx;
    drive += fx;
    const usage = Math.abs(fx) / w.grip;
    const available =
      w.grip *
      Math.sqrt(Math.max(0, 1 - usage * usage)) *
      (1 - 0.88 * w.lock) *
      (1 - 0.71 * w.slip);
    reserve += available;
    const yaw = p.yawRate + p.spin;
    const rolling = p.v - yaw * x,
      lateralSpeed = p.side + yaw * f;
    const tan = Math.tan(steer);
    w.steer = isFront ? Math.atan(tan / (1 - (x * tan) / c.base)) : 0;
    const slipAngle = Math.atan2(
      rolling * Math.tan(w.steer) - lateralSpeed,
      Math.max(4, Math.abs(rolling)),
    );
    const stiffness = isFront ? 10.4 : 12.2;
    const fy =
      available *
      Math.tanh(stiffness * slipAngle) *
      (isFront ? 1 : 1 - 0.71 * p.drift);
    w.lateral = fy;
    lateral += fy;
    moment += fy * (isFront ? 1 - c.bias : -c.bias) * c.base - fx * x;
    spin = Math.max(spin, w.slip);
    lock = Math.max(lock, w.lock);
  }
  p.tyreSlip = spin;
  p.brakeLock = lock * sat(speed / 6);
  return { drive, lateral, moment, reserve };
}
export function rotateWheels(
  p: Driver,
  c: Setup,
  dt: number,
  hand: boolean,
  gas: number,
) {
  for (let i = 0; i < 4; i++) {
    const w = p.corners[i],
      side = i % 2 ? 1 : -1;
    const angular = p.yawRate + p.spin;
    const v =
      (p.v - angular * side * c.track) * Math.cos(w.steer) +
      (p.side + angular * c.front) * Math.sin(w.steer);
    const drive =
      v *
      (1 + w.slip * 0.52 + (i < 2 ? 0 : p.drift * gas * 0.42)) *
      (1 - w.lock);
    w.spin += dt * (hand && i >= 2 ? (gas * p.rpm) / 102 : drive / c.radius);
  }
  p.wheel = (p.corners[0].spin + p.corners[1].spin) / 2;
  p.rearWheel = (p.corners[2].spin + p.corners[3].spin) / 2;
}
