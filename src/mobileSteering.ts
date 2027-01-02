// @input/mobile — positive values steer right, independent of camera orbit.
export const steeringModes = ["Buttons", "Wheel", "Tilt"] as const;
export type SteeringMode = (typeof steeringModes)[number];
export const normalizeSteering = (value: unknown): SteeringMode =>
  steeringModes.includes(value as SteeringMode) ? value as SteeringMode : "Buttons";

const clamp = (n: number, l = -1, h = 1) => Math.min(h, Math.max(l, n));
export const wrapDegrees = (n: number) => ((n + 180) % 360 + 360) % 360 - 180;
const degrees = (n: number) => n * 180 / Math.PI;

export class TouchWheel {
  pointer: number | null = null;
  angle = 0;
  private cx = 0;
  private cy = 0;
  private radius = 1;
  private startX = 0;
  private startAngle = 0;
  private last = 0;
  private hub = false;
  static readonly limit = 135;

  begin(id: number, x: number, y: number, cx: number, cy: number, radius: number) {
    if (this.pointer !== null || radius <= 0) return false;
    this.pointer = id;
    this.cx = cx;
    this.cy = cy;
    this.radius = radius;
    this.hub = Math.hypot(x - cx, y - cy) < radius * 0.28;
    this.startX = x;
    this.startAngle = this.angle;
    this.last = degrees(Math.atan2(y - cy, x - cx));
    return true;
  }

  move(id: number, x: number, y: number) {
    if (this.pointer !== id) return;
    let next = this.angle;
    if (this.hub) next = this.startAngle + (x - this.startX) / this.radius * 110;
    else if (Math.hypot(x - this.cx, y - this.cy) > this.radius * 0.15) {
      const angle = degrees(Math.atan2(y - this.cy, x - this.cx));
      next += wrapDegrees(angle - this.last);
      this.last = angle;
    }
    this.angle = clamp(next, -TouchWheel.limit, TouchWheel.limit);
  }

  end(id: number) {
    if (this.pointer === id) this.pointer = null;
  }

  reset() {
    this.pointer = null;
    this.angle = 0;
  }

  step(dt: number) {
    if (this.pointer === null) {
      this.angle *= Math.exp(-Math.max(dt, 0) * 18);
      if (Math.abs(this.angle) < 0.15) this.angle = 0;
    }
    return this.angle / TouchWheel.limit;
  }
}

// DeviceOrientationEvent values are in the device's natural portrait axes.
// Convert them into the current display axes, including inverted landscape.
export function screenTilt(beta: number | null, gamma: number | null, orientation: number) {
  if (beta == null || gamma == null || !Number.isFinite(beta) ||
      !Number.isFinite(gamma) || !Number.isFinite(orientation)) return null;
  const angle = ((Math.round(orientation / 90) * 90) % 360 + 360) % 360;
  return angle === 90 ? beta : angle === 180 ? -gamma : angle === 270 ? -beta : gamma;
}

export class TiltSteering {
  ready = false;
  value = 0;
  private raw: number | null = null;
  private zero: number | null = null;
  private orientation: number | null = null;

  reset() {
    this.ready = false;
    this.value = 0;
    this.raw = this.zero = this.orientation = null;
  }

  center() {
    this.zero = this.raw;
    this.value = 0;
  }

  sample(beta: number | null, gamma: number | null, orientation: number) {
    const raw = screenTilt(beta, gamma, orientation);
    if (raw === null) return false;
    const changed = !this.ready || this.orientation !== orientation;
    this.raw = raw;
    if (changed) {
      this.orientation = orientation;
      this.center();
    }
    this.ready = true;
    return changed;
  }

  step(dt: number) {
    const diff = this.ready && this.raw !== null && this.zero !== null
      ? wrapDegrees(this.raw - this.zero) : 0;
    // 2.5-degree dead zone; maximum steering at 29 degrees from neutral.
    const target = Math.sign(diff) * clamp((Math.abs(diff) - 2.5) / 26.5, 0, 1);
    this.value += (target - this.value) * (1 - Math.exp(-Math.max(dt, 0) * 14));
    if (target === 0 && Math.abs(this.value) < 0.005) this.value = 0;
    return this.value;
  }
}
