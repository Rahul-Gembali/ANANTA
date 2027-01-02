// @gameplay/events — scored by the same fixed 100 Hz clock as the car.
// No rendering or wall clock dependencies. A daily course is frozen at launch.
import { clamp, random, routes, type Driver, type Road } from "./drive.ts";
import { clock } from "./trip.ts";

export const kinds = ["rally", "weave", "drift", "tea", "daily"] as const;
export type Kind = (typeof kinds)[number];
export type Gate = { s: number; lane: number; name: string };
type Stage = { route: number; gates: Gate[] };
export type Course = {
  id: Kind;
  name: string;
  tag: string;
  objective: string;
  rules: string;
  stages: Stage[];
  timed: boolean;
  targets: number[];
  seed: number;
  day: string;
};
export const medals = ["Unranked", "Bronze", "Silver", "Gold"];
export const dayIST = (ms = Date.now()) =>
  new Date(ms + 19800000).toISOString().slice(0, 10);
const stage = (
  route: number,
  distances: number[],
  lanes: number[],
  names: string[] = [],
): Stage => ({
  route,
  gates: distances.map((s, i) => ({
    s,
    lane: lanes[i],
    name: names[i] || "Gate " + (i + 1),
  })),
});
export function course(id: Kind, seed: number, day = dayIST()): Course {
  const defaults = { seed, day: "", id, timed: true };
  switch (id) {
    case "rally":
      return {
        ...defaults,
        name: "India Rally",
        tag: "3 stages · 9 checkpoints",
        objective:
          "Race through the city, along the coast and up to Snow Pass.",
        rules:
          "Drive straight through India Gate. Cross all nine checkpoints. Missing a gold lane adds 3 seconds. Impacts and recoveries cost 3 seconds.",
        stages: [
          stage(
            3,
            [91, 167, 284],
            [-3.7, 3.7, -3.7],
            ["India Gate", "Jaipur", "North exit"],
          ),
          stage(
            0,
            [140, 440, 690],
            [3.7, -3.7, 3.7],
            ["Coastal road", "Sea crossing", "Headland"],
          ),
          stage(
            5,
            [140, 380, 600],
            [-3.7, 3.7, -3.7],
            ["Snow line", "High pass", "Summit"],
          ),
        ],
        targets: [100, 65, 43],
      };
    case "tea":
      return {
        ...defaults,
        name: "Chai Express",
        tag: "3 deliveries · Western Ghats",
        objective: "Deliver chai to three mountain stops against the clock.",
        rules:
          "Stop inside each green zone for half a second. Release the brake at rest. Overshot a stop? Reverse back. Each impact or recovery adds 3 seconds.",
        stages: [
          stage(
            1,
            [170, 400, 660],
            [0, 0, 0],
            ["Tea garden", "Hill café", "Lookout"],
          ),
        ],
        targets: [85, 56, 39],
      };
    case "drift":
      return {
        ...defaults,
        name: "Thar Drift",
        tag: "60 seconds · Desert",
        objective: "Chain controlled slides for the highest score in a minute.",
        rules:
          "Above 30 km/h, steer briefly and tap the handbrake. Keep moving forward and link slides within 2 seconds for up to 4× points. Straighten out to bank your chain. A hit or recovery wipes unbanked points.",
        stages: [stage(4, [], [])],
        timed: false,
        targets: [250, 850, 1800],
      };
    case "weave":
      return {
        ...defaults,
        name: "Konkan Slalom",
        tag: "9 gates · Coast",
        objective: "Weave through alternating gates and build a streak.",
        rules:
          "Aim the centre of your car between the posts. Each gate earns 100 points plus 25 per consecutive hit, up to 200. A miss, crash or recovery breaks the streak. Finish quickly for up to 300 bonus points.",
        stages: [
          stage(
            0,
            [80, 165, 260, 340, 440, 535, 625, 730, 830],
            [-4, 4, -4, 4, -4, 4, -4, 4, -4],
          ),
        ],
        timed: false,
        targets: [600, 1150, 1575],
      };
    case "daily": {
      const dailySeed = (Number(day.replaceAll("-", "")) % 99999) + 1,
        r = random(dailySeed);
      const route = [0, 1, 2, 4, 5][Math.floor(r() * 5)];
      let s = 0,
        last = 0;
      const gates = Array.from({ length: 8 }, (_, i) => {
        s += 76 + Math.floor(r() * 34);
        const lanes = [-4, 0, 4].filter((x) => x !== last);
        last = lanes[Math.floor(r() * lanes.length)];
        return { s, lane: last, name: "Gate " + (i + 1) };
      });
      return {
        ...defaults,
        day,
        seed: dailySeed,
        name: "Daily Dash",
        tag:
          routes[route] + " · " + day.slice(5).split("-").reverse().join("/"),
        objective:
          "Race today’s eight-gate route. A new course arrives at midnight IST.",
        rules:
          "Follow the highlighted lane. Missing a gate adds 5 seconds. Impacts and recoveries add 3 seconds. Everyone gets the same layout for the day.",
        stages: [{ route, gates }],
        targets: [64, 45, 30],
      };
    }
  }
}
export const displayScore = (c: Course, n: number) =>
  c.timed ? clock(n) : Math.round(n).toLocaleString("en-US") + " pts";
export const medal = (c: Course, n: number) =>
  c.targets.filter((t) => (c.timed ? n <= t : n >= t)).length;
export const recordKey = (c: Course) =>
  "ananta-standalone-event-1-" + c.id + "-" + (c.day || c.seed);
export function improvement(c: Course, n: number, previous: number | null) {
  return previous === null || (c.timed ? n < previous : n > previous);
}
export function record(c: Course) {
  try {
    const v = localStorage.getItem(recordKey(c));
    return v !== null && Number.isFinite(+v) && +v >= 0 ? +v : null;
  } catch {
    return null;
  }
}
export const halfLane = 3.05,
  stopDepth = 9,
  stopHalf = 6.7;
export class Challenge {
  stageIndex = 0;
  index = 0;
  elapsed = 0;
  penalty = 0;
  hits = 0;
  faults = 0;
  streak = 0;
  longest = 0;
  points = 0;
  hold = 0;
  started = false;
  finished = false;
  offRoute = false;
  lastHit: Driver["hit"] = null;
  splits: number[] = [];
  chain = 0;
  combo = 0;
  chainTime = 0;
  sliding = false;
  frontier = 0;
  lastS = 0;
  lastX = -2.12;
  cue = "";
  cueUntil = 0;
  pulse = 0;
  bad = false;
  course: Course;
  constructor(c: Course) {
    this.course = c;
  }
  get stage() {
    return this.course.stages[this.stageIndex];
  }
  get gate() {
    return this.stage?.gates[this.index];
  }
  get id() {
    return this.course.id;
  }
  get bonus() {
    return this.id === "weave"
      ? Math.round((clamp(60 - this.elapsed, 0, 30) * 10 * this.hits) / 9)
      : 0;
  }
  get score() {
    if (this.course.timed)
      return Math.round(Math.max(0, this.elapsed + this.penalty) * 10) / 10;
    return Math.round(this.points + (this.id === "weave" ? this.bonus : 0));
  }
  say(message: string, bad = false) {
    this.cue = message;
    this.cueUntil = this.elapsed + 1.35;
    this.pulse++;
    this.bad = bad;
  }
  fault(recovery = false) {
    if (!this.started || this.finished) return;
    this.faults++;
    this.streak = 0;
    this.hold = 0;
    if (this.course.timed) this.penalty += 3;
    const cost = this.course.timed
      ? "+3 s"
      : this.id === "drift"
        ? "Chain lost"
        : "Streak lost";
    this.chain = this.combo = this.chainTime = 0;
    this.sliding = false;
    this.say((recovery ? "Recovery" : "Impact") + " · " + cost, true);
  }
  recover(p: Driver) {
    this.fault(true);
    this.offRoute = false;
    this.lastS = p.s;
    this.lastX = p.x;
    this.lastHit = p.hit;
  }
  bank() {
    if (this.chain > 0) {
      this.points += Math.round(this.chain);
      this.say("Banked +" + Math.round(this.chain));
    }
    this.chain = this.combo = this.chainTime = 0;
  }
  private drift(p: Driver, dt: number, contact: boolean) {
    // Score fresh road once. Reversing or spinning in place cannot farm points.
    const advance = clamp(p.s - this.frontier, 0, dt * 105);
    this.frontier = Math.max(this.frontier, p.s);
    const slip =
      (Math.atan2(Math.abs(p.side), Math.max(p.v, 1)) * 180) / Math.PI;
    const valid =
      !contact &&
      p.v > 5 &&
      p.drift > 0.17 &&
      slip >= 6 &&
      slip < 65 &&
      advance > 0;
    if (valid) {
      if (!this.sliding) this.combo = Math.min(4, this.combo + 1);
      this.longest = Math.max(this.longest, this.combo);
      this.chain += advance * (2 + Math.min(30, slip) * 0.19) * this.combo;
      this.chainTime = 2;
    } else if (this.chainTime > 0) {
      this.chainTime -= dt;
      if (this.chainTime <= 0) this.bank();
    }
    // Brief fluctuations in tyre angle do not count as a new slide.
    if (valid || this.chainTime < 1.72) this.sliding = valid;
    if (this.elapsed >= 60 - 1e-8) {
      this.elapsed = 60;
      this.bank();
      return this.finish();
    }
  }
  private finish() {
    this.finished = true;
    return "finish" as const;
  }
  tick(p: Driver, road: Road, dt: number): "stage" | "finish" | undefined {
    if (this.finished) return;
    if (!this.started) {
      this.lastX = p.x;
      if (Math.hypot(p.v, p.side) < 0.1) return;
      this.started = true;
    }
    this.elapsed += dt;
    const contact = !!p.hit && p.hit !== this.lastHit;
    if (contact) this.fault();
    this.lastHit = p.hit;
    if (this.id === "drift") return this.drift(p, dt, contact);
    const g = this.gate;
    const previous = this.lastS,
      priorX = this.lastX;
    this.lastS = p.s;
    this.lastX = p.x;
    if (this.id === "tea") {
      if (
        Math.abs(p.s - g.s) <= stopDepth &&
        Math.abs(p.x - road.x(p.s)) <= stopHalf &&
        Math.hypot(p.v, p.side) < 0.85 &&
        !contact
      )
        this.hold += dt;
      else this.hold = 0;
      if (this.hold < 0.5) return;
      this.hold = 0;
      this.hits++;
      this.say("Delivered · " + g.name);
    } else {
      if (road.city)
        this.offRoute = Math.abs(p.x) > 10 || p.s > g.s + 1 || p.s < -10;
      if (p.s < g.s || previous >= g.s) return;
      const x =
        priorX +
        ((p.x - priorX) * (g.s - previous)) / (p.s - previous) -
        road.x(g.s);
      if (road.city && Math.abs(x) > 9.8) {
        this.offRoute = true;
        return;
      }
      this.offRoute = false;
      const hit = Math.abs(x - g.lane) <= halfLane;
      if (hit) {
        this.hits++;
        this.streak++;
        this.longest = Math.max(this.longest, this.streak);
      } else this.streak = 0;
      if (this.id === "rally") {
        if (!hit) this.penalty += 3;
        this.say(hit ? "Gold lane ✓" : g.name + " · +3 s", !hit);
      } else if (this.id === "daily") {
        if (!hit) this.penalty += 5;
        this.say(hit ? "On target" : "Miss · +5 s", !hit);
      } else {
        const add = hit ? Math.min(200, 75 + 25 * this.streak) : 0;
        this.points += add;
        this.say(
          hit ? "+" + add + " · " + this.streak + " in a row" : "Gate missed",
          !hit,
        );
      }
    }
    if (++this.index < this.stage.gates.length) return;
    this.splits.push(this.score);
    if (this.stageIndex + 1 === this.course.stages.length) return this.finish();
    this.stageIndex++;
    this.index = 0;
    this.lastS = 0;
    this.say(routes[this.stage.route] + " · Stage " + (this.stageIndex + 1));
    return "stage";
  }
}
