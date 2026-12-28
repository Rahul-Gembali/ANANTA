import { addDent, type Dent } from "./damage.ts";
import { onAvenue } from "./districts.ts";
// @drive/routes — metres, seconds and radians. s increases toward world -Z.
export const routes = [
  "Konkan Coast",
  "Western Ghats",
  "Monsoon Forest",
  "Ananta City",
  "Thar Desert",
  "Snow Pass",
  "Grand Tour",
];
export const cars = [
  {
    name: "Vayu GT",
    type: "Grand tourer",
    speed: 296,
    power: 505,
    launch: 3.8,
    grip: 1,
    colors: ["#fd5517", "#f5eee4", "#1a94a7", "#ffc245", "#781e35", "#343948"],
  },
  {
    name: "Tejas R",
    type: "Track coupé",
    speed: 328,
    power: 690,
    launch: 3.1,
    grip: 1.08,
    colors: ["#d82934", "#efebdc", "#2861c7", "#aeed4b", "#73398e", "#32333c"],
  },
  {
    name: "Arka X",
    type: "Sport crossover",
    speed: 243,
    power: 370,
    launch: 5.4,
    grip: 0.91,
    colors: ["#416c58", "#e1dfd9", "#ab8b62", "#427096", "#c84e2a", "#363640"],
  },
  {
    name: "Agni RS",
    type: "Winged supercar",
    speed: 342,
    power: 770,
    launch: 2.8,
    grip: 1.15,
    colors: ["#ff641b", "#ffe026", "#41e586", "#dd344c", "#80befa", "#f7f2ef"],
  },
  {
    name: "Vajra E",
    type: "Electric hypercar",
    speed: 356,
    power: 1080,
    launch: 2.3,
    grip: 1.17,
    colors: ["#eeeef3", "#21a4ff", "#a59df2", "#ffd85e", "#24d9c9", "#7e858e"],
  },
];
export const defaults = {
  car: 0,
  paint: [0, 0, 0, 0, 0],
  route: 3,
  time: 17.7,
  clock: 0,
  weather: "Clear",
  traffic: 4,
  physics: "Arcade",
  brakeDrift: true,
  damage: true,
  grip: true,
  stats: true,
  solo: false,
  clouds: true,
  quality: "Auto",
  volume: 45,
  mute: false,
  fov: 62,
  shake: 25,
  autoLights: true,
  assist: 60,
  shadows: true,
  flakes: true,
  parallax: true,
  cascades: true,
  smoke: true,
  heat: true,
  rays: true,
  blur: true,
  volumetric: true,
  aces: true,
  planar: true,
  roadMirror: true,
  transmission: true,
  caustics: true,
  reflect: true,
  display: true,
  steer: "Buttons",
  seed: 23,
  fog: 0,
  bloom: true,
  steerSpeed: 55,
  touchSize: 100,
  orbitReset: true,
  exposure: 100,
  camDist: 6.8,
  trafficSpeed: 85,
  weatherIntensity: 80,
  wetness: 0,
  wind: 18,
  volumeMotor: 75,
  volumeWorld: 75,
  volumeTyre: 75,
  cityExit: true,
};
export const clamp = (n, l = 0, h = 1) => Math.min(h, Math.max(l, n));
export const mix = (a, b, t) => a + (b - a) * t;
export const rand = (n) => {
  let x = Math.sin(n * 143.896 + 39.77) * 47135.31;
  return x - Math.floor(x);
};
export function random(seed: number) {
  return () => rand(seed++);
}
export const nearest = (n, unit = 112) => Math.round(n / unit) * unit;
// Continuous, seeded value noise. The same distance recreates the same road
// after crossing a floating origin in either direction.
export function noise(q: number, seed: number) {
  const i = Math.floor(q),
    t = q - i;
  return mix(
    rand(i + seed * 431),
    rand(i + 1 + seed * 431),
    t * t * (3 - 2 * t),
  );
}
export function biome(s: number, r: number, seed = 23) {
  if (r !== 6) return r;
  const section = Math.floor((s + 240) / 1200),
    group = Math.floor(section / 5);
  const stride = group === 0 ? 1 : 1 + Math.floor(rand(seed + group * 397) * 4);
  return [0, 1, 2, 4, 5][((section - group * 5) * stride) % 5];
}
export class Road {
  id: number;
  seed: number;
  constructor(id = 0, seed = 23) {
    this.id = id;
    this.seed = seed;
  }
  get city() {
    return this.id === 3;
  }
  x(s) {
    if (this.city) return 0;
    let k = s + (this.seed - 23) * 87;
    return (
      31 * Math.sin(k / 126) -
      10 * Math.sin(k / 58) +
      6 * Math.sin(k / 39) +
      52 * (noise(k / 354, this.seed) - 0.5) +
      7 * (noise(k / 167, this.seed + 15) - 0.5)
    );
  }
  y(s) {
    if (this.city) return 0;
    let k = s + (this.seed - 23) * 41;
    return (
      (this.id === 0 ? 0.35 : this.id === 6 ? 0.62 : 1) *
      (7 * Math.sin(k / 173) +
        2.55 * Math.cos(k / 77) +
        4.5 * (noise(k / 480, this.seed + 27) - 0.5))
    );
  }
  yaw(s) {
    return Math.atan((this.x(s + 1) - this.x(s - 1)) / 2);
  }
  pitch(s) {
    return Math.atan((this.y(s + 1) - this.y(s - 1)) / 2);
  }
  inside(x, s) {
    return this.city
      ? (Math.min(Math.abs(x - nearest(x)), Math.abs(s - nearest(s))) <= 8.9 ||
          onAvenue(x, s)) &&
          Math.max(Math.abs(x), Math.abs(s)) < 345
      : Math.abs(x - this.x(s)) < 8.55;
  }
}
export function initial(road: Road, s = 0) {
  return {
    x: road.x(s) - 2.12,
    s,
    yaw: road.yaw(s),
    v: 0,
    side: 0,
    spin: 0,
    steer: 0,
    wheel: 0,
    rearWheel: 0,
    dist: 0,
    damage: 0,
    dents: [] as Dent[],
    lastFace: 0,
    lastForce: 0,
    impact: 0,
    slip: 0,
    drift: 0,
    driftHold: 0,
    driftDir: 0,
    roll: 0,
    tilt: 0,
    rpm: 850,
    gear: 1,
    cool: 0,
  };
}
export type Driver = ReturnType<typeof initial>;
export function impact(
  p: Driver,
  strength: number,
  damage: boolean,
  x = 0,
  z = -1,
) {
  const face = Math.abs(x) > Math.abs(z) ? Math.sign(x) : 2 * Math.sign(z);
  if (
    strength <= 1.4 ||
    (p.cool > 0 && p.lastFace === face && strength <= p.lastForce * 1.35)
  )
    return;
  p.cool = 0.32;
  p.lastFace = face;
  p.lastForce = strength;
  p.impact = Math.max(p.impact, clamp(strength / 19, 0.06, 1));
  p.tilt = clamp(p.tilt + z * p.impact * 0.052, -0.09, 0.09);
  p.roll = clamp(p.roll + x * p.impact * 0.064, -0.14, 0.14);
  if (damage) {
    p.damage = clamp(p.damage + (strength - 1.4) * 0.017);
    addDent(p.dents, x, z, strength);
  }
}
// @physics/handling — assisted arcade and slip-based handling share one integrator
export function drive(
  p: Driver,
  road: Road,
  opts: typeof defaults,
  input: { turn: number; gas: number; brake: number; hand: boolean },
  dt: number,
) {
  const car = cars[opts.car],
    sim = opts.physics !== "Arcade",
    wet = opts.grip
      ? 1 -
        Math.max(
          opts.wetness * 0.0026,
          (({ Rain: 0.23, Storm: 0.36, Snow: 0.41 }[opts.weather] || 0) *
            opts.weatherIntensity) /
            80,
        )
      : 1;
  const old = p.v,
    sign = Math.sign(old),
    speed = Math.abs(old),
    tire = car.grip * wet * (input.hand ? 0.36 : 1);
  // @physics/drift — a short brake tap unloads the rear. Remember the
  // initiating turn so opposite lock catches the slide instead of flipping it.
  const turn = Math.abs(input.turn);
  const counter = input.turn * p.driftDir < -0.16 && p.drift > 0.08;
  const entry =
    (input.hand || (opts.brakeDrift && input.brake > 0.24)) &&
    turn > 0.24 &&
    old > (input.hand ? 5.5 : 8.3) &&
    !counter;
  if (entry) {
    p.driftDir = Math.sign(input.turn);
    p.driftHold = input.hand ? 0.52 : 0.38;
  } else p.driftHold = Math.max(0, p.driftHold - dt);
  if (counter || old < 4 || p.impact > 0.35) p.driftHold = 0;
  const powered =
    p.drift > 0.18 && input.gas > 0.18 && input.turn * p.driftDir > 0.18;
  const target = counter
    ? 0
    : clamp((old - 3) / 5) * (p.driftHold > 0 ? 1 : powered ? 0.86 : 0);
  p.drift = mix(
    p.drift,
    target,
    1 - Math.exp(-dt * (target > p.drift ? 12 : counter ? 8 : 4.7)),
  );
  if (p.drift < 0.005 && !target) {
    p.drift = p.driftDir = 0;
  }
  p.impact *= Math.exp(-dt * 6);
  p.cool = Math.max(0, p.cool - dt);
  let a =
    input.gas *
      (old < -0.3 ? 16 : (32.8 / car.launch) * (1 - 0.5 * clamp(speed / 90))) -
    input.brake * (old > 0.3 ? 15 * tire * (1 - 0.47 * p.drift) : 4.3);
  if (input.hand) a = -sign * Math.min(speed / dt, 8 - 3 * p.drift);
  const friction =
    0.52 + 0.00035 * speed * speed + Math.abs(p.steer) * speed * 0.032;
  if (!a || sign === Math.sign(a)) a -= sign * Math.min(speed / dt, friction);
  p.v = clamp(old + a * dt, -13, car.speed / 3.6);
  if (sign * p.v < 0 && speed > 0.08) p.v = 0;
  p.steer = mix(
    p.steer,
    input.turn,
    1 - Math.exp(-dt * (input.turn ? 4 + opts.steerSpeed / 12 : 10)),
  );
  const steer =
    (p.steer * 0.59) /
    (1 + speed * (sim ? 0.064 : 0.072) + speed * speed * 0.00075);
  const demand = (p.v * Math.tan(steer)) / 2.7;
  const maxRate = ((sim ? 11 : 17) * Math.sqrt(tire)) / Math.max(7, speed);
  let omega = clamp(demand, -maxRate, maxRate) * (input.hand ? 1.65 : 1);
  const yawLimit = clamp((sim ? 20 : 26) / Math.max(speed, 12), 0.48, 1.48);
  const yawTarget =
    clamp(p.steer * 1.55, -1, 1) * yawLimit * (input.hand ? 1.19 : 1);
  omega = mix(omega, yawTarget, p.drift);
  if (
    !road.city &&
    p.drift < 0.05 &&
    speed > 3 &&
    !input.turn &&
    !input.hand &&
    opts.assist
  ) {
    const t = road.yaw(p.s + sign * speed * 0.32),
      diff = Math.atan2(Math.sin(t - p.yaw), Math.cos(t - p.yaw));
    if (Math.abs(diff) < 0.67)
      omega += clamp(diff * opts.assist * 0.055, -maxRate, maxRate);
  }
  const momentum = Math.hypot(p.v, p.side);
  // Collision spin rotates the chassis under its momentum until grip returns.
  if (Math.abs(p.spin) > 0.001) {
    const angle = p.spin * dt,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const longitudinal = p.v * c + p.side * s;
    p.side = p.side * c - p.v * s;
    p.v = longitudinal;
  }
  p.yaw += (omega + p.spin) * dt;
  p.spin *= Math.exp(-3.1 * dt);
  const grip = mix(tire * (sim ? 5 : 10), wet * (sim ? 2.1 : 1.65), p.drift);
  p.side += (-omega * p.v - p.side * grip) * dt;
  // Converting forward speed to lateral speed must not add kinetic energy.
  if (p.drift > 0) {
    const scale = Math.min(
      1,
      momentum / Math.max(0.01, Math.hypot(p.v, p.side)),
    );
    p.side *= scale;
    p.v *= scale;
  }
  p.side = clamp(p.side, -Math.max(12, speed * 0.7), Math.max(12, speed * 0.7));
  p.slip = clamp(
    Math.abs(p.side) / 6 + (input.hand ? speed / 16 : 0) + p.drift * 0.24,
  );
  if (p.drift > 0) p.v *= Math.exp(-dt * 0.12 * p.drift * p.slip);

  const xx = p.x + (Math.sin(p.yaw) * p.v + Math.cos(p.yaw) * p.side) * dt,
    ss = p.s + (Math.cos(p.yaw) * p.v - Math.sin(p.yaw) * p.side) * dt;
  if (
    road.inside(xx, ss) ||
    (road.city && opts.cityExit && Math.abs(xx) < 8.8 && Math.abs(ss) >= 344)
  ) {
    p.x = xx;
    p.s = ss;
  } else {
    // Slide along the barrier. Only the incoming normal velocity causes
    // damage, even if the car is travelling fast parallel to the shoulder.
    const vx = (xx - p.x) / dt,
      vs = (ss - p.s) / dt;
    let nx = 0,
      ns = 0;
    if (!road.city) {
      const angle = road.yaw(ss),
        sign = Math.sign(xx - road.x(ss));
      nx = sign * Math.cos(angle);
      ns = -sign * Math.sin(angle);
    } else if (!road.inside(xx, p.s)) nx = Math.sign(vx);
    else if (!road.inside(p.x, ss)) ns = Math.sign(vs);
    else if (Math.abs(vx) > Math.abs(vs)) nx = Math.sign(vx);
    else ns = Math.sign(vs);
    const hit = Math.max(0, nx * vx + ns * vs),
      sn = Math.sin(p.yaw),
      cs = Math.cos(p.yaw);
    const right = nx * cs - ns * sn,
      front = nx * sn + ns * cs;
    impact(p, hit, opts.damage, right, -front);
    const tangent = vx * ns - vs * nx;
    const slide =
      tangent - Math.sign(tangent) * Math.min(Math.abs(tangent), hit * 0.18);
    const bounce = hit * 0.12 * clamp((hit - 1) / 6);
    const ux = slide * ns - bounce * nx,
      us = -slide * nx - bounce * ns;
    p.v = ux * sn + us * cs;
    p.side = ux * cs - us * sn;
    p.spin = clamp(p.spin - right * front * hit * 0.055, -1.65, 1.65);
    if (!road.city) {
      p.s += us * dt;
      const center = road.x(p.s);
      p.x = center + clamp(p.x + ux * dt - center, -8.53, 8.53);
    } else if (road.inside(p.x + ux * dt, p.s + us * dt)) {
      p.x += ux * dt;
      p.s += us * dt;
    }
  }
  p.dist += Math.abs(p.v) * dt;
  p.wheel += (p.v * dt) / 0.36;
  // The driven axle can spin during a stationary burnout or lock in a slide.
  p.rearWheel += input.hand
    ? (input.gas * p.rpm * dt) / 102
    : ((p.v * dt) / 0.36) * (1 + p.drift * input.gas * 0.45);
  p.roll = mix(p.roll, clamp(omega * p.v * 0.005, -0.115, 0.115), dt * 6);
  p.tilt = mix(p.tilt, clamp((p.v - old) / dt, -19, 19) * 0.004, dt * 5);
  const gears = [0, 14, 24, 36, 49, 65, 90, 120];
  p.gear = p.v < -0.15 ? -1 : gears.slice(1).findIndex((n) => speed < n) + 1;
  p.rpm = mix(
    p.rpm,
    clamp(
      850 +
        (speed / gears[Math.max(1, p.gear)]) * 5950 +
        input.gas * (input.hand ? 5100 : 400 + p.drift * 1550),
      850,
      7650,
    ),
    dt * 9,
  );
}
