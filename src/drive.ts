import { addDent, type Dent } from "./damage.ts";
import {
  chassis,
  suspensionState,
  sampleRoad,
  suspend,
  tyres,
  roadGrip,
  rotateWheels,
} from "./chassis.ts";
import { guidance } from "./assistance.ts";
import { playerHulls } from "./contact.ts";
import { confine } from "./edges.ts";
import { cityRoad } from "./districts.ts";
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
  customPaint: ["", "", "", "", ""],
  finish: "Gloss",
  tripPlan: [
    { route: 0, km: 2 },
    { route: 1, km: 2 },
    { route: 5, km: 1 },
  ],
  route: 3,
  time: 17.7,
  clock: 0,
  weather: "Clear",
  traffic: 4,
  passing: true,
  volumeTraffic: 65,
  physics: "Arcade",
  brakeDrift: true,
  abs: true,
  tractionControl: true,
  bendAssist: false,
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
  assist: 0,
  steeringVersion: 2,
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
  mirror: true,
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
    ...suspensionState(),
    grade: road.pitch(s) * Math.cos(road.yaw(s)),
    bank: -road.pitch(s) * Math.sin(road.yaw(s)),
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
  // Transmit the shock to the nearest strut first, without permanently
  // changing alignment or taking steering away from the driver.
  for (let i = 0; i < 4; i++) {
    const corner = p.corners[i];
    const weight =
      (1 + (i % 2 ? 1 : -1) * x) * (1 + (i < 2 ? -1 : 1) * z) * 0.25;
    corner.velocity = clamp(
      corner.velocity - 0.58 * weight * p.impact,
      -1.3,
      1.3,
    );
  }
  if (damage) {
    p.damage = clamp(p.damage + (strength - 1.4) * 0.017);
    addDent(p.dents, x, z, strength);
  }
}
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
      if (last > 0 && last !== p.gear) p.shift = chassis[car].shift;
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
    sim = opts.physics !== "Arcade";
  const cfg = chassis[opts.car];
  const old = p.v,
    sign = Math.sign(old),
    speed = Math.abs(old);
  const wet = roadGrip(opts, speed);
  const mu = car.grip * wet * (sim ? 11.65 : 14.55);
  sampleRoad(p, road, cfg, dt);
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
  const gas = clamp(input.gas),
    pedal = clamp(input.brake);
  const auto = guidance(
    p,
    road,
    mu,
    opts.assist,
    opts.bendAssist !== false,
    input.hand || turn > 0.02,
  );
  const cut = cfg.shift
    ? 1 - 0.67 * Math.sin((Math.PI * p.shift) / cfg.shift)
    : 1;
  // A positive brake pedal must bring the car to rest before selecting reverse.
  // Braking wins over throttle when both pedals are held.
  if (old > 0.2) p.reverseDelay = 0.32;
  else p.reverseDelay = Math.max(0, p.reverseDelay - dt);
  const reverse = pedal > 0 && !gas && old <= 0.02 && !p.reverseDelay;
  const braking = (pedal > 0 && !reverse) || (gas > 0 && old < 0) || input.hand;
  p.load = mix(
    p.load,
    pedal || p.bendBrake > 0 ? 0 : gas,
    1 - Math.exp(-dt * (gas > p.load ? 14 : 8)),
  );
  const throttle = gas * (0.66 + 0.34 * p.load);
  let request =
    throttle * cut * (33.5 / car.launch) * (1 - 0.5 * clamp(speed / 90));
  if (pedal)
    request = reverse
      ? -4.3 * pedal
      : -sign * pedal * 16.4 * (1 - 0.47 * p.drift);
  else if (gas && old < 0) request = gas * 16;
  if (input.hand) request = -sign * (8 - 3 * p.drift);
  if (!braking && !reverse && old > 0) request = Math.min(request, auto.cap);
  const stopping = braking || p.bendBrake > 0;
  p.braking = Math.max(
    !reverse ? pedal : 0,
    clamp(p.bendBrake / mu),
    input.hand ? 1 : 0,
  );
  const response = counter ? 20 : turn ? 4 + opts.steerSpeed / 12 : 11;
  p.steer = mix(p.steer, input.turn, 1 - Math.exp(-dt * response));
  const steer =
    (p.steer * 0.59 * cfg.agility) /
    (1 + speed * (sim ? 0.064 : 0.072) + speed * speed * 0.00075);
  p.wheelAngle = clamp(
    steer + Math.atan((auto.rate * cfg.base) / Math.max(5, speed)),
    -0.61,
    0.61,
  );
  if (!stopping && !reverse) {
    // Leave longitudinal headroom for the requested turn before traction control.
    const used = clamp(
      Math.abs((p.v * Math.tan(p.wheelAngle) * speed) / cfg.base) / mu,
    );
    if (opts.tractionControl !== false && used > 0.1)
      request = Math.min(request, mu * Math.sqrt(1 - used * used * 0.78));
  }
  const forces = tyres(
    p,
    cfg,
    opts,
    dt,
    request,
    mu,
    input.hand,
    stopping,
    p.wheelAngle,
    gas,
  );
  const drag =
    0.48 + 0.00035 * speed * speed + Math.abs(p.steer) * speed * 0.031;
  const engine =
    !gas && !pedal && !input.hand && speed > 0.4
      ? opts.car === 4
        ? 1.35
        : 0.39 + (1.03 * p.rpm) / 7650
      : 0;
  let a = forces.drive - sign * Math.min(speed / dt, drag + engine);
  if (!road.city && speed > 0.45 && !input.hand)
    a -= 9.81 * Math.sin(road.pitch(p.s)) * Math.cos(p.yaw);
  p.v = clamp(old + a * dt, -13, car.speed / 3.6);
  if (sign * p.v < 0 && !reverse) p.v = 0;
  if ((braking || (!pedal && !gas)) && Math.abs(p.v) < 0.008) p.v = 0;
  const demand = (p.v * Math.tan(steer)) / cfg.base;
  const maxRate =
    (mu *
      (sim ? 0.99 : 1.13) *
      Math.max(0.16, Math.min(1, forces.reserve / mu))) /
    Math.max(7, speed);
  const targetRate = clamp(demand + auto.rate, -maxRate, maxRate);
  const limit = clamp((sim ? 20 : 26) / Math.max(speed, 12), 0.48, 1.48);
  const slideRate =
    clamp(p.steer * 1.55, -1, 1) * limit * (input.hand ? 1.19 : 1);
  // The tyre moment acts about the vertical axis. Blend into a kinematic
  // steering solution when wheel speeds are too low to estimate slip angles.
  const inertia = (cfg.base * cfg.base + cfg.track * cfg.track * 4) * 0.14;
  const dynamic =
    clamp((speed - 4) / 9) *
    (sim ? 0.68 : 0.39) *
    (auto.engaged ? 0.14 : 1) *
    (1 - p.drift);
  const servo = mix(targetRate, slideRate, p.drift);
  const natural = p.yawRate + dt * (forces.moment / inertia - p.yawRate * 1.65);
  const controlled = mix(
    p.yawRate,
    servo,
    1 -
      Math.exp(
        -dt * cfg.agility * (counter ? 43 : p.drift > 0.1 ? 30 : sim ? 14 : 21),
      ),
  );
  p.yawRate = mix(controlled, clamp(natural, -maxRate, maxRate), dynamic);
  const omega = p.yawRate * clamp(speed / 1.5);
  const momentum = Math.hypot(p.v, p.side);
  // Rotate velocity into the new body frame exactly. Yaw by itself never
  // adds kinetic energy. A collision can still move a stationary car sideways.
  const delta = (omega + p.spin) * dt,
    cos = Math.cos(delta),
    sin = Math.sin(delta);
  const v = p.v * cos + p.side * sin;
  p.side = p.side * cos - p.v * sin;
  p.v = v;
  p.yaw += delta;
  p.spin *= Math.exp(-3.1 * dt);
  const restoring = -p.side * wet * (sim ? 6 : 10);
  const normal = mix(
    restoring,
    forces.lateral,
    clamp((speed - 2) / 9) * (auto.engaged ? 0.42 : sim ? 0.84 : 0.62),
  );
  const grip = clamp(normal, -mu, mu);
  const driftForce = -p.side * wet * (counter ? 4.8 : sim ? 2.1 : 1.65);
  const lateral = mix(grip, driftForce, p.drift);
  p.side += dt * lateral;
  const scale = Math.min(
    1,
    momentum / Math.max(0.00001, Math.hypot(p.v, p.side)),
  );
  p.side *= scale;
  p.v = clamp(p.v * scale, -13, car.speed / 3.6);
  if (speed < 1 && !p.spin && Math.abs(p.side) < 0.025) p.side = 0;
  p.slip = clamp(
    p.tyreSlip * 0.77 +
      p.brakeLock * 0.62 +
      Math.abs(p.side) / 6 +
      (input.hand ? speed / 16 : 0) +
      p.drift * 0.24,
  );
  if (p.drift > 0) p.v *= Math.exp(-dt * 0.12 * p.drift * p.slip);
  suspend(p, cfg, dt, (p.v - old) / dt, lateral);
  p.x += (Math.sin(p.yaw) * p.v + Math.cos(p.yaw) * p.side) * dt;
  p.s += (Math.cos(p.yaw) * p.v - Math.sin(p.yaw) * p.side) * dt;
  const hit = confine(
    p,
    road,
    playerHulls[opts.car],
    opts.collisions,
    opts.cityExit,
  );
  if (hit) {
    p.scrape = Math.max(
      p.scrape,
      clamp((hit.scrape - 3) / 19) * clamp(hit.force * 6),
    );
    impact(p, hit.force, opts.damage, hit.x, hit.z, hit.scrape);
  }
  p.dist += Math.hypot(p.v, p.side) * dt;
  rotateWheels(p, cfg, dt, input.hand, gas);
  transmission(p, opts.car, gas, input.hand, dt);
}
