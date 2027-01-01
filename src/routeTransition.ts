// A world swap is hidden behind a brief fade. The covered phase lasts an
// entire paint; the reveal starts only on the frame AFTER the new scene draws.
export type RouteTransition = {
  route: number;
  speed: number;
  phase: "cover" | "swap" | "prime" | "reveal";
  since: number;
};
export const beginRouteTransition = (route: number, speed: number, now: number): RouteTransition =>
  ({ route, speed, phase: "cover", since: now });
const ease = (n: number) => {
  const x = Math.max(0, Math.min(1, n));
  return x * x * (3 - 2 * x);
};
export function advanceRouteTransition(c: RouteTransition, now: number) {
  if (c.phase === "cover") {
    const opacity = ease((now - c.since) / 230);
    if (opacity >= 1) c.phase = "swap";
    return { opacity, swap: false, freeze: true, done: false };
  }
  if (c.phase === "swap") {
    c.phase = "prime";
    return { opacity: 1, swap: true, freeze: true, done: false };
  }
  if (c.phase === "prime") {
    c.phase = "reveal";
    c.since = now;
  }
  const opacity = 1 - ease((now - c.since) / 340);
  return { opacity, swap: false, freeze: false, done: opacity <= 0 };
}
