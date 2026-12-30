import {
  avenues,
  avenuePath,
  ringRadius,
  exitRadius,
  edge,
  rotateRoad,
  feeder,
  streets,
  junction,
} from "./districts.ts";
import { clamp, rand, biome, routes } from "./drive.ts";
import { $, format } from "./ui";
export function instruments() {
  const el = $("#fx") as HTMLCanvasElement,
    ctx = el.getContext("2d"),
    map = ($("#map") as HTMLCanvasElement).getContext("2d");
  const plan = new Path2D();
  for (const [block, k] of avenues) {
    const [x, y] = block.split(",").map(Number);
    plan.moveTo(x * 112, -y * 112 - (k > 0 ? 0 : 112));
    for (const [u, v] of avenuePath(k)) plan.lineTo(x * 112 + u, -y * 112 - v);
  }
  for (const u of streets) {
    plan.moveTo(u, -edge);
    plan.lineTo(u, edge);
    plan.moveTo(-edge, -u);
    plan.lineTo(edge, -u);
    for (let side = 0; side < 4; side++) {
      const end = u ? junction(u) : exitRadius;
      for (let k = 0; k <= 14; k++) {
        const v = edge + ((end - edge) * k) / 14,
          [x, s] = rotateRoad(feeder(u, v, side), v, side);
        if (!k) plan.moveTo(x, -s);
        else plan.lineTo(x, -s);
      }
    }
  }
  plan.moveTo(ringRadius, 0);
  plan.arc(0, 0, ringRadius, 0, Math.PI * 2);
  let flash = 0;
  function frame(
    p,
    o,
    road,
    t,
    view,
    weather,
    lights,
    signal,
    garage,
    wipe,
    low,
    fleet,
  ) {
    const w = innerWidth,
      h = innerHeight;
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    const c = ctx;
    c.clearRect(0, 0, w, h);
    const inside = [1, 5].includes(view) && !garage;
    const rain = ["Rain", "Storm"].includes(weather);
    if (!garage && o.display) {
      const label =
        road.city && Math.abs(Math.hypot(p.x, p.s) - ringRadius) < 11
          ? "Outer Ring Road"
          : road.id === 6
            ? routes[biome(p.s, 6, road.seed)]
            : routes[road.id];
      if ($("#way").textContent !== label) $("#way").textContent = label;
      $("#kmh").textContent = String(
        Math.round(Math.hypot(p.v, p.side) * 3.6),
      ).padStart(3, "0");
      $("#gear").textContent = p.gear < 0 ? "R" : p.v === 0 ? "N" : p.gear;
      $("#trip").textContent =
        (p.dist / 1000).toFixed(2) + " KM  ·  " + format(o.time);
      $("#speed u").style.width = clamp(p.rpm / 7800) * 100 + "%";
      $("#meters").textContent =
        Math.round(p.rpm) +
        " RPM   ·   " +
        Math.round(100 - (o.collisions && o.damage ? p.damage : 0) * 100) +
        "% BODY";
      $("#condition").textContent =
        (signal === -1 || signal === 2 ? "◀  " : "") +
        weather +
        (lights ? "  ·  LIGHTS" : "") +
        (signal > 0 ? "  ▶" : "") +
        (road.city
          ? Math.abs(p.s) < 9 && o.cityExit && Math.abs(p.x) > 336
            ? p.x > 0
              ? "  ·  GHATS"
              : "  ·  COAST"
            : Math.abs(p.x) < 9 && o.cityExit && Math.abs(p.s) > 192
              ? p.s > 0
                ? "  ·  HIGHWAY ↑"
                : "  ·  GRAND TOUR ↓"
              : ""
          : road.id === 6
            ? "  ·  GRAND TOUR"
            : "  ·  HWY");
      const angle = Math.round(
        (Math.atan2(Math.abs(p.side), Math.max(p.v, 1)) * 180) / Math.PI,
      );
      if (p.drift > 0.17 && p.v > 4 && angle >= 6)
        $("#condition").textContent = "DRIFT  ·  " + angle + "°";
      else if (p.absActive > 0 && o.abs)
        $("#condition").textContent += "  ·  ABS";
      else if (p.tcActive > 0 && o.tractionControl)
        $("#condition").textContent += "  ·  TC";
      else if (p.bendBrake > 0.7) $("#condition").textContent += "  ·  BEND";
      map.clearRect(0, 0, 300, 300);
      map.save();
      map.translate(150, 165);
      map.rotate(-p.yaw);
      map.strokeStyle = "#8593a2";
      map.lineWidth = 20;
      map.beginPath();
      if (road.city) {
        map.translate(-p.x, p.s);
      } else
        for (let j = -230; j <= 230; j += 5)
          map.lineTo(road.x(p.s + j) - p.x, -j);
      if (road.city) map.stroke(plan);
      else map.stroke();
      map.lineWidth = 4;
      map.strokeStyle = "#fff";
      if (road.city) map.stroke(plan);
      else map.stroke();
      for (const q of fleet) {
        if ((p.x - q.x) ** 2 + (p.s - q.s) ** 2 > 190 ** 2) continue;
        map.fillStyle =
          q.brake > 0 ? "#ff4b4b" : q.indicator ? "#ffc24a" : "#57dfd0";
        map.strokeStyle = "#102636";
        map.lineWidth = 2;
        map.beginPath();
        map.arc(
          q.x - (road.city ? 0 : p.x),
          (road.city ? 0 : p.s) - q.s,
          q.id === 7 || q.id === 8 ? 8 : 6,
          0,
          2 * Math.PI,
        );
        map.fill();
        map.stroke();
      }
      map.restore();
      map.fillStyle = "#ff642a";
      map.beginPath();
      map.moveTo(150, 125);
      map.lineTo(176, 189);
      map.lineTo(150, 178);
      map.lineTo(124, 189);
      map.closePath();
      map.strokeStyle = "#fff";
      map.stroke();
      map.fill();
    }
    if (inside) {
      c.fillStyle = "#111620";
      c.beginPath();
      c.moveTo(0, h * 0.73);
      c.quadraticCurveTo(w * 0.5, h * 0.66, w, h * 0.73);
      c.lineTo(w, h);
      c.lineTo(0, h);
      c.fill();
      let x = w * (view === 1 ? 0.54 : 0.86);
      c.fillStyle = "#070c12";
      c.beginPath();
      c.ellipse(x, h * 0.842, w * 0.169, h * 0.117, 0, 0, 7);
      c.fill();
      c.fillStyle = "#fefefe";
      c.textAlign = "center";
      c.font = "italic 800 " + Math.round(h * 0.056) + 'px "Barlow Condensed"';
      c.fillText(
        Math.round(Math.hypot(p.v, p.side) * 3.6) + " KM/H",
        x,
        h * 0.837,
      );
      c.fillStyle = "#ff6531";
      c.fillRect(x - 0.078 * w, h * 0.857, (w * 0.156 * p.rpm) / 7800, 4);
      c.save();
      c.translate(x, h * 1.017);
      c.rotate(p.steer * 2.25);
      c.lineWidth = w * 0.026;
      c.strokeStyle = "#242934";
      c.beginPath();
      c.arc(0, 0, w * 0.175, 0, 7);
      c.stroke();
      c.fillStyle = "#343946";
      c.fillRect(-0.17 * w, -0.013 * w, 0.34 * w, 0.035 * w);
      c.fillStyle = "#ff692f";
      c.fillRect(-6, -0.188 * w, 12, 0.026 * w);
      c.restore();
      c.fillStyle = "#10141b";
      for (let s of [0, 1]) {
        c.beginPath();
        c.moveTo(w * s, 0);
        c.lineTo(w * (s ? 0.855 : 0.145), 0);
        c.lineTo(s * w, 0.82 * h);
        c.fill();
      }
    }
    if (rain) {
      const sweep = Math.abs(Math.sin(t * 3.9));
      if (inside) {
        // Beads collect on the glass between passes of the wipers.
        const wave = Math.asin(sweep);
        for (let i = 0; i < o.weatherIntensity * (low ? 1.1 : 2); i++) {
          const u = 0.13 + 0.74 * rand(i + 5),
            v = 0.06 + 0.61 * rand(i + 905);
          const radius = 0.7 + rand(i + 230) * 1.95;
          const age = (t * (0.28 + rand(i + 410) * 0.3) + rand(i + 349)) % 1;
          const x = u * w,
            y = v * h + age ** 4 * 28;
          if (y > h * 0.68) continue;
          let opacity = Math.sin(age * Math.PI);
          if (wipe) {
            const pass = Math.asin(clamp((0.71 - y / h) / 0.56));
            if (wave > pass) continue;
            opacity *= clamp((pass - wave) * 1.5);
          }
          c.globalAlpha = opacity;
          c.fillStyle = "#18253552";
          c.beginPath();
          c.ellipse(x, y, radius, radius * (1 + age ** 3), 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = "#e6f6ffb0";
          c.beginPath();
          c.arc(
            x - radius * 0.23,
            y - radius * 0.43,
            radius * 0.44,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
        c.globalAlpha = 1;
      }
      if (inside && wipe && rain) {
        c.strokeStyle = "#070914";
        c.lineWidth = 7;
        for (let i of [0.37, 0.77]) {
          c.beginPath();
          c.moveTo(w * i, h * 0.707);
          c.lineTo(w * (i - 0.292 + 0.27 * sweep), h * (0.68 - 0.54 * sweep));
          c.stroke();
        }
      }
      if (weather === "Storm" && t % 12 < 0.113) {
        c.fillStyle = "#d0e8ff60";
        c.fillRect(0, 0, w, h);
      }
    }
    if (!garage && p.impact > 0.01) {
      c.fillStyle = "rgba(245,93,39," + p.impact * 0.14 + ")";
      c.fillRect(0, 0, w, h);
    }
    if (!garage && inside && o.collisions && o.damage && p.damage > 0.1) {
      const front = p.dents
        .filter((d) => !d.side && d.sign < 0)
        .sort((a, b) => b.depth - a.depth)[0];
      if (!front || front.depth < 0.52) return;
      const severity = clamp((front.depth - 0.42) * 1.6);
      const origin = w * (0.5 + front.along * 0.32);
      c.strokeStyle = "rgba(245,245,255,.42)";
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 0; i < 22; i++) {
        c.moveTo(origin, 0.28 * h);
        for (let j = 1; j < 6; j++)
          c.lineTo(
            origin + j * 31 * Math.sin(i) * severity + rand(j + i) * 12,
            0.28 * h + j * 26 * Math.cos(i) * severity + rand(j - i) * 10,
          );
      }
      c.stroke();
    }
  }
  return frame;
}
