import { routes, clamp, type Driver } from "./drive.ts";
export const highways = [0, 1, 2, 4, 5, 6];
export const clock = (s: number) =>
  Math.floor(Math.round(s * 10) / 600) +
  ":" +
  ((Math.round(s * 10) % 600) / 10).toFixed(1).padStart(4, "0");
export type Leg = { route: number; km: number };
export function validTrip(raw: unknown): raw is Leg[] {
  return (
    Array.isArray(raw) &&
    raw.length > 0 &&
    raw.length <= 8 &&
    raw.every(
      (q) =>
        q && highways.includes(q.route) && [1, 2, 5, 10, 20].includes(q.km),
    )
  );
}
export class Trip {
  legs: Leg[] = [];
  index = 0;
  seconds = 0;
  penalty = 0;
  started = false;
  hit: Driver["hit"] = null;
  splits: number[] = [];
  get current() {
    return this.legs[this.index];
  }
  get score() {
    return this.seconds + this.penalty;
  }
  start(plan: Leg[]) {
    if (!validTrip(plan)) throw new Error("Invalid itinerary");
    Object.assign(this, new Trip());
    this.legs = plan.map((q) => ({ ...q }));
  }
  tick(p: Driver, dt: number) {
    if (!this.current) return;
    if (!this.started && p.v < 0.1) return;
    this.started = true;
    this.seconds += dt;
    if (p.hit && p.hit !== this.hit) this.penalty += 3;
    this.hit = p.hit;
    if (p.s < this.current.km * 1000) return;
    this.splits.push(this.score);
    this.index++;
    return this.current ? "leg" : "finish";
  }
  summary(p: Driver) {
    const leg = this.current;
    if (!leg) return "";
    const pct = clamp(p.s / (leg.km * 1000));
    return (
      this.index +
      1 +
      "/" +
      this.legs.length +
      "  ·  " +
      ((1 - pct) * leg.km).toFixed(2) +
      " km  ·  " +
      clock(this.seconds) +
      (this.penalty ? "  +" + this.penalty + "s" : "")
    );
  }
}
export const itinerary = (legs: Leg[]) =>
  legs.map((q) => routes[q.route] + " · " + q.km + " km").join(" → ");
