import { clamp, mix, type Driver } from "./drive.ts";
type Actor = {
  x: number;
  s: number;
  yaw: number;
  brake: number;
  indicator: number;
};
type Frame = {
  t: number;
  driver: Driver;
  traffic: Actor[];
  lights: boolean;
  signal: number;
  sky: string;
  hour: number;
};
const capacity = 241;
export class Recorder {
  frames: Frame[] = [];
  start = 0;
  length = 0;
  reset() {
    this.start = this.length = 0;
    this.frames.length = 0;
  }
  get(n: number) {
    return this.frames[(this.start + n) % capacity];
  }
  get duration() {
    return this.length > 1 ? this.get(this.length - 1).t - this.get(0).t : 0;
  }
  capture(
    t: number,
    p: Driver,
    fleet: Actor[],
    lights: boolean,
    signal: number,
    sky: string,
    hour: number,
    force = false,
  ) {
    if (this.length && !force && t - this.get(this.length - 1).t < 0.04999)
      return;
    // Fixed ring. Copy moving state only, without holding scene objects.
    const index = (this.start + this.length) % capacity;
    if (this.length === capacity) this.start = (this.start + 1) % capacity;
    else this.length++;
    const slot = (this.frames[index] ??= {
      t,
      driver: { ...p, corners: [] },
      traffic: [],
      lights,
      signal,
      sky,
      hour,
    });
    Object.assign(slot, { t, lights, signal, sky, hour });
    const corners = slot.driver.corners;
    Object.assign(slot.driver, p, {
      corners,
      dents: p.dents.map((d) => ({ ...d })),
    });
    for (let j = 0; j < 4; j++)
      Object.assign((corners[j] ??= {} as any), p.corners[j]);
    slot.traffic.length = fleet.length;
    for (let j = 0; j < fleet.length; j++) {
      const { x, s, yaw, brake, indicator } = fleet[j];
      Object.assign((slot.traffic[j] ??= {} as any), {
        x,
        s,
        yaw,
        brake,
        indicator,
      });
    }
  }
  sample(at: number) {
    if (!this.length) return null;
    const t = this.get(0).t + clamp(at, 0, this.duration);
    let lo = 0,
      hi = this.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.get(mid).t <= t) lo = mid;
      else hi = mid - 1;
    }
    const a = this.get(lo),
      b = this.get(Math.min(lo + 1, this.length - 1)),
      f = clamp((t - a.t) / Math.max(0.00001, b.t - a.t));
    function pose<T extends { x: number; s: number; yaw: number }>(x: T, y: T) {
      if (!y || Math.abs(y.s - x.s) + Math.abs(y.x - x.x) > 25) return { ...x };
      return {
        ...x,
        x: mix(x.x, y.x, f),
        s: mix(x.s, y.s, f),
        yaw:
          x.yaw +
          Math.atan2(Math.sin(y.yaw - x.yaw), Math.cos(y.yaw - x.yaw)) * f,
      };
    }
    const p = pose(a.driver, b.driver);
    for (const key of ["tilt", "roll", "travel", "grade", "bank"] as const)
      p[key] = mix(a.driver[key], b.driver[key], f);
    p.corners = p.corners.map((q, i) => ({
      ...q,
      spin: mix(q.spin, b.driver.corners[i].spin, f),
      offset: mix(q.offset, b.driver.corners[i].offset, f),
    }));
    return {
      ...a,
      t,
      driver: p,
      traffic: a.traffic.map((q, i) => pose(q, b.traffic[i])),
    };
  }
}
