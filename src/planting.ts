import { clamp } from "./drive.ts";

// Radial bounds in units of plant height, including the outermost leaf corners.
// Width compression applies to BOTH the branches and their leaf clusters.
export function plantWidth(kind: number) {
  return kind === 1 ? 0.73 : kind === 2 ? 0.81 : 0.72;
}
export function plantRadius(kind: number, h: number) {
  return h * plantWidth(kind) * (kind === 1 ? 1.46 : kind === 2 ? 0.62 : 0.78);
}
export function cityPlant(x: number, z: number, h: number) {
  const edge = 10.65 + plantRadius(0, h);
  return [clamp(x, edge, 112 - edge), clamp(z, edge, 112 - edge)];
}
// Road quads linearly interpolate endpoints every four metres. Test the
// complete footprint against both ends of every nearby strip, including
// strips beyond the chunk seam. Set the roots at the new terrain height.
export function setback(
  center: (s: number) => number,
  s: number,
  offset: number,
  radius: number,
) {
  const x = center(s),
    side = Math.sign(offset) || 1;
  let gap = 10.65 + radius;
  for (
    let k = Math.floor((s - radius) / 4);
    k <= Math.ceil((s + radius) / 4);
    k++
  )
    gap = Math.max(gap, 10.65 + radius + side * (center(4 * k) - x));
  return Math.max(Math.abs(offset), gap);
}
