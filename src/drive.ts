import { addDent, type Dent } from "./damage.ts";
import { cityRoad, cityExitAt, ringRadius } from "./districts.ts";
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
  collisions: true,
  damage: true,
  volumeCrash: 65,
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
  mountainSnow: true,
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
// Match the Grand Tour transition width and the same boundaries in reverse.
export function snowStrength(s: number, id: number, seed: number) {
  if (id !== 6) return id === 5 ? 1 : 0;
  const band = (s + 240) / 1200;
  const blend = clamp(0.5 + 6 * (band - Math.round(band)));
  return mix(
    +(biome(s - 100, id, seed) === 5),
    +(biome(s + 100, id, seed) === 5),
    blend * blend * (3 - 2 * blend),
  );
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
    return this.city ? cityRoad(x, s) : Math.abs(x - this.x(s)) < 8.55;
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
    hit: null as null | {
      x: number;
      z: number;
      force: number;
      scrape: number;
      yaw: number;
      worldX: number;
      worldS: number;
    },
    scrape: 0,
    shift: 0,
    load: 0,
    yawRate: 0,
    pitchRate: 0,
    rollRate: 0,
    travel: 0,
    travelRate: 0,
    tyreSlip: 0,
    brakeLock: 0,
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
  scrape = 0,
) {
  const face = Math.abs(x) > Math.abs(z) ? Math.sign(x) : 2 * Math.sign(z);
  if (
    strength <= 1.4 ||
    (p.cool > 0 && p.lastFace === face && strength <= p.lastForce * 1.35)
  )
    return;
  p.hit = {
    x,
    z,
    force: strength,
    scrape,
    yaw: p.yaw,
    worldX: p.x,
    worldS: p.s,
  };
  p.driftHold = 0;
  p.drift *= 0.35;
  p.cool = 0.32;
  p.lastFace = face;
  p.lastForce = strength;
  p.impact = Math.max(p.impact, clamp(strength / 19, 0.06, 1));
  p.pitchRate = clamp(p.pitchRate + z * p.impact * 1.18, -1.55, 1.55);
  p.rollRate = clamp(p.rollRate + x * p.impact * 1.28, -1.65, 1.65);
  p.tilt = clamp(p.tilt + 0.01 * p.pitchRate, -0.076, 0.076);
  p.roll = clamp(p.roll + 0.01 * p.rollRate, -0.09, 0.09);
  p.travelRate = -p.impact * 0.53;
  if (damage) {
    p.damage = clamp(p.damage + (strength - 1.4) * 0.017);
    addDent(p.dents, x, z, strength);
  }
}
// Per-car wheelbase (m), suspension frequency (rad/s), shift time and lateral response.
const setup = [
  [2.81, 13, 0.155, 0.96],
  [2.87, 16, 0.105, 1.08],
  [2.87, 10, 0.23, 0.88],
  [2.68, 17, 0.09, 1.12],
  [2.75, 15, 0, 1.02],
];
const ratios = [0, 0.184, 0.31, 0.462, 0.626, 0.81, 1.02];
export function clearImpact(p: Driver) {
  p.impact = p.cool = p.scrape = p.spin = p.lastForce = 0;
  p.hit = null;
  p.pitchRate = p.rollRate = p.travelRate = p.travel = 0;
}
function transmission(
  p: Driver,
  car: number,
  gas: number,
  hand: boolean,
  dt: number,
) {
  const electric = car === 4;
  const scale = cars[car].speed / 3.6;
  const speed = Math.abs(p.v);
  p.shift = Math.max(0, p.shift - dt);
  const last = p.gear;
  if (p.v < -0.15) p.gear = -1;
  else if (electric) p.gear = 1;
  else {
    p.gear = Math.max(1, p.gear);
    // Separate shift thresholds prevent gear hunting at constant speed.
    if (!p.shift && !hand) {
      const up = 0.78 + 0.21 * gas;
      const down = 0.55 + 0.19 * gas;
      while (p.gear < 6 && speed > scale * ratios[p.gear] * up) p.gear++;
      while (p.gear > 1 && speed < scale * ratios[p.gear - 1] * down) p.gear--;
      if (last > 0 && last !== p.gear) p.shift = setup[car][2];
    }
  }
  const range = electric ? scale : p.gear < 0 ? 15 : scale * ratios[p.gear];
  const revs =
    (electric ? 0 : 850) +
    (speed / range) * (electric ? 7500 : 6180) +
    gas * (hand ? 5100 : 400 + p.drift * 1550);
  p.rpm = mix(
    p.rpm,
    clamp(revs, electric ? 0 : 850, 7650),
    1 - Math.exp(-dt * (p.shift ? 19 : 10)),
  );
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
  const [wheelbase, spring, shiftTime, agility] = setup[opts.car];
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
  if (!opts.collisions && (p.hit || p.impact || p.scrape)) clearImpact(p);
  p.scrape *= Math.exp(-dt * 9);
  const gas = clamp(input.gas);
  p.load = mix(p.load, gas, 1 - Math.exp(-dt * (gas > p.load ? 12 : 7)));
  const cut = shiftTime
    ? 1 - 0.67 * Math.sin((Math.PI * p.shift) / shiftTime)
    : 1;
  let a =
    gas *
      cut *
      (old < -0.3 ? 16 : (32.8 / car.launch) * (1 - 0.5 * clamp(speed / 90))) -
    input.brake * (old > 0.3 ? 15 * tire * (1 - 0.47 * p.drift) : 4.3);
  const traction = (sim ? 11.8 : 14.6) * car.grip * wet;
  p.tyreSlip = clamp((a - traction) / Math.max(traction, 1));
  a = clamp(a, -traction * 1.11, traction);
  p.brakeLock = clamp((input.brake * 0.98 - wet * 0.7) * clamp(speed / 12));
  if (input.hand) a = -sign * Math.min(speed / dt, 8 - 3 * p.drift);
  const friction =
    0.52 + 0.00035 * speed * speed + Math.abs(p.steer) * speed * 0.032;
  if (!a || sign === Math.sign(a)) a -= sign * Math.min(speed / dt, friction);
  if (!gas && !input.brake && !input.hand && speed > 0.4)
    a -= sign * (opts.car === 4 ? 1.35 : 0.39 + (1.03 * p.rpm) / 7650);
  if (!road.city && speed > 0.45 && !input.hand)
    a -= 9.81 * Math.sin(road.pitch(p.s)) * Math.cos(p.yaw);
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
  const demand = (p.v * Math.tan(steer) * agility) / wheelbase;
  // Friction ellipse. Heavy braking leaves less grip to turn the car.
  const used = clamp(Math.abs(a) / traction);
  const corner = Math.sqrt(1 - (sim ? 0.74 : 0.43) * used * used);

  const maxRate =
    ((sim ? 11 : 17) * Math.sqrt(tire) * corner) / Math.max(7, speed);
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
  // Follow a tangent only after the driver has turned onto the circle.
  if (
    road.city &&
    opts.assist &&
    p.v > 4 &&
    !input.hand &&
    !input.turn &&
    p.drift < 0.05
  ) {
    const error = Math.hypot(p.x, p.s) - ringRadius;
    if (Math.abs(error) < 9.9) {
      const a = Math.atan2(p.s, -p.x);
      const d = Math.cos(a - p.yaw) > 0 ? 1 : -1;
      const delta = a + (d < 0 ? Math.PI : 0) - p.yaw;
      const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
      if (Math.abs(angle) < 0.48)
        omega += clamp(
          (angle + d * error * 0.019) * opts.assist * 0.055 +
            (d * speed) / ringRadius,
          -maxRate,
          maxRate,
        );
    }
  }
  // A little yaw inertia, bypassed when countersteering to catch a slide.
  p.yawRate = mix(
    p.yawRate,
    omega,
    1 -
      Math.exp(
        -dt * agility * (counter ? 42 : p.drift > 0.1 ? 30 : sim ? 13 : 21),
      ),
  );
  omega = p.yawRate * clamp(speed / 1.5);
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
    p.tyreSlip * 0.72 +
      Math.abs(p.side) / 6 +
      (input.hand ? speed / 16 : 0) +
      p.drift * 0.24,
  );
  if (p.drift > 0) p.v *= Math.exp(-dt * 0.12 * p.drift * p.slip);

  const xx = p.x + (Math.sin(p.yaw) * p.v + Math.cos(p.yaw) * p.side) * dt,
    ss = p.s + (Math.cos(p.yaw) * p.v - Math.sin(p.yaw) * p.side) * dt;
  if (
    road.inside(xx, ss) ||
    (road.city && opts.cityExit && cityExitAt(xx, ss, 0) >= 0)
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
    } else if (
      Math.abs(Math.hypot(p.x, p.s) - ringRadius) <= 9.9 &&
      Math.abs(Math.hypot(xx, ss) - ringRadius) > 9.9
    ) {
      const radius = Math.hypot(xx, ss),
        outward = Math.sign(radius - ringRadius);
      nx = (xx / radius) * outward;
      ns = (ss / radius) * outward;
    } else if (!road.inside(xx, p.s)) nx = Math.sign(vx);
    else if (!road.inside(p.x, ss)) ns = Math.sign(vs);
    else if (Math.abs(vx) > Math.abs(vs)) nx = Math.sign(vx);
    else ns = Math.sign(vs);
    const hit = Math.max(0, nx * vx + ns * vs),
      sn = Math.sin(p.yaw),
      cs = Math.cos(p.yaw);
    const right = nx * cs - ns * sn,
      front = nx * sn + ns * cs;
    const tangent = vx * ns - vs * nx;
    if (opts.collisions) {
      if (hit > 0.03)
        p.scrape = Math.max(
          p.scrape,
          clamp((Math.abs(tangent) - 3) / 19) * clamp(hit * 6),
        );
      // Corner strikes load the leading edge of the panel.
      const flank = Math.abs(right) > Math.abs(front);
      impact(
        p,
        hit,
        opts.damage,
        flank ? Math.sign(right) : clamp(right * 1.8, -0.93, 0.93),
        flank ? clamp(-front * 2, -0.91, 0.91) : -Math.sign(front),
        Math.abs(tangent),
      );
    }
    const slide =
      tangent -
      Math.sign(tangent) *
        Math.min(Math.abs(tangent), hit * (opts.collisions ? 0.18 : 0));
    const bounce = opts.collisions
      ? hit * (0.155 - 0.102 * clamp(hit / 39)) * clamp((hit - 1) / 6)
      : 0;
    const ux = slide * ns - bounce * nx,
      us = -slide * nx - bounce * ns;
    p.v = ux * sn + us * cs;
    p.side = ux * cs - us * sn;
    if (opts.collisions)
      p.spin = clamp(p.spin - right * front * hit * 0.072, -1.65, 1.65);
    else if (!road.city) {
      const angle = road.yaw(p.s);
      const diff = angle - p.yaw;
      p.yaw +=
        Math.atan2(
          Math.sin(diff) * Math.sign(Math.cos(diff)),
          Math.abs(Math.cos(diff)),
        ) * clamp(dt * 6);
    }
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
  // Damped suspension integrates longitudinal and lateral weight transfer.
  const acc = clamp((p.v - old) / dt, -17, 15);
  const pitch = acc * (opts.car === 2 ? 0.0036 : 0.00255);
  const roll = clamp(
    omega * p.v * (opts.car === 2 ? 0.004 : 0.00285),
    -0.075,
    0.075,
  );
  const stiffness = spring * spring,
    damping = 1.38 * spring;
  p.pitchRate += ((pitch - p.tilt) * stiffness - p.pitchRate * damping) * dt;
  p.rollRate += ((roll - p.roll) * stiffness - p.rollRate * damping) * dt;
  p.tilt = clamp(p.tilt + p.pitchRate * dt, -0.076, 0.076);
  p.roll = clamp(p.roll + p.rollRate * dt, -0.09, 0.09);
  p.travelRate += (-p.travel * stiffness * 1.7 - p.travelRate * damping) * dt;
  p.travel = clamp(p.travel + p.travelRate * dt, -0.044, 0.044);
  transmission(p, opts.car, gas, input.hand, dt);
}
