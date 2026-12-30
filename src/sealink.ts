import { biome, Road } from "./drive.ts";
import { waypoint } from "./districts.ts";
import { setback } from "./planting.ts";

// One crossing per coastal band. Leave sign gantries, mixed-biome seams
// and roadside stops undisturbed, including on the return trip.
export function crossing(road: Road, j: number) {
  if (road.city || biome(j * 80, road.id, road.seed) !== 0) return false;
  const band = Math.floor(j / 15);
  const start = 2 + (((Math.imul(band, 19) ^ road.seed) >>> 0) % 4);
  for (let k = 0; k < 4; k++) {
    const n = band * 15 + start + k;
    if (Math.abs(n) % 7 === 1 || waypoint(n, road.seed) >= 0) continue;
    return n === j;
  }
  return false;
}
export function seaLink(b, lit, rail, X, Y, s0, rod) {
  const mid = s0 + 40,
    y = Y(mid),
    x = X(mid),
    stone = 0xeee1cd;
  for (const sign of [-1, 1]) {
    // Concrete deck follows the road samples, with a solid fascia at the inlet.
    for (let d = 0; d < 80; d += 4) {
      const pt = (u, w, h) => [X(s0 + u) + sign * w, Y(s0 + u) + h, -u];
      const a = pt(d, 14.8, -0.06),
        c = pt(d + 4, 14.8, -0.06);
      b.quad(pt(d, 9.94, -0.06), pt(d + 4, 9.94, -0.06), c, a, 0x837b72);
      b.quad(a, c, pt(d + 4, 14.8, -1.38), pt(d, 14.8, -1.38), 0x837b72);
    }
    const foot = x + sign * setback(X, mid, sign * 12.3, 1.35);
    const head = x + sign * 5.32;
    const column = (a, h, c, H, r, col) => {
      const dx = c - a;
      b.geo(rod, (a + c) / 2, (h + H) / 2, -40, r, H - h, r, col, 0, dx);
    };
    b.box(foot, y - 6.1, -40, 2.43, 15.8, 2.36, 0xab9e8f);
    column(foot, y + 0.8, head, y + 30, 1.05, stone);
    column(head, y + 30, head, y + 34, 0.89, stone);
    lit.box(head, y + 34.14, -40, 0.36, 0.27, 0.36, 0xff4938);
    for (let i = 0; i < 8; i++) {
      const d = 8 + 4 * i;
      for (const dir of [-1, 1]) {
        const s = mid + dir * d,
          base = Y(s) + 0.7,
          end = y + 25.8 + i * 0.96;
        // Keep the lowest segment of every cable outside the guard rail on bends.
        const u = X(s) + sign * setback(X, s, sign * 11, 1.44);
        const v = head + sign * Math.max(0, 30 - (end - y)) * 0.24;
        const angle = Math.atan2(dir * d, v - u);
        rail.geo(
          rod,
          (u + v) / 2,
          (base + end) / 2,
          -40 - (dir * d) / 2,
          0.078,
          end - base,
          0.078,
          0xfbf1d5,
          angle,
          Math.hypot(d, v - u),
        );
        b.box(u, base - 0.7, -40 - dir * d, 1.22, 2.25, 1.27, stone);
        lit.box(u, base + 0.47, -40 - dir * d, 0.44, 0.12, 0.47, 0xffbb63);
      }
    }
  }
  b.box(x, y + 30, -40, 11.4, 1.31, 1.5, stone);
  b.box(x, y + 14, -40, 18.53, 0.89, 1.48, stone);
  lit.box(x, y + 13.67, -40, 16, 0.114, 1.55, 0xffc268);
}
