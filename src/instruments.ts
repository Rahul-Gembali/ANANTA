import { seat } from "./cabin";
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

    const inside = [1, 5].includes(view) && !garage;
    const rain = ["Rain", "Storm"].includes(weather);
    // A clear exterior view needs no composited windshield or damage layer.
    const hide = !inside && !rain && (garage || p.impact <= 0.01);
    if (el.hidden !== hide) el.hidden = hide;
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
    if (hide) return;
    c.clearRect(0, 0, w, h);
    if (inside) {
      const { x, y, r } = seat(w / h, view);
      c.save();
      c.translate(x * w, y * h);
      c.scale((r * h) / 106, (r * h) / 106);
      c.textAlign = "center";
      const speed = Math.round(Math.hypot(p.v, p.side) * 3.6);
      const gear = p.gear < 0 ? "R" : !speed ? "N" : p.gear;
      c.fillStyle = "#111922";
      c.beginPath();
      c.roundRect(-81, 28, 162, 84, 12);
      c.fill();
      c.fillStyle = "#080e15";
      c.beginPath();
      c.roundRect(-78, 30, 156, 80, 10);
      c.fill();
      for (let k = 0; k < 23; k++) {
        c.fillStyle =
          (p.rpm / 7800) * 23 >= k + 1
            ? k > 18
              ? "#ff5428"
              : "#74e3de"
            : "#31414b";
        c.fillRect(-55 + 4.84 * k, 36 + Math.abs(11 - k) * 0.39, 3.37, 5);
      }
      c.fillStyle = "#f6fbff";
      c.font = "italic 800 37px sans-serif";
      c.fillText(String(speed), 0, 77);
      c.font = "bold 12px sans-serif";
      c.fillStyle = "#bfd4df";
      c.fillText("KM/H", 0, 93);
      c.fillStyle = "#ff813e";
      c.font = "italic bold 24px sans-serif";
      c.fillText(String(gear), -50, 74);
      c.font = "bold 12px sans-serif";
      c.fillStyle = lights ? "#55efff" : "#849eab";
      if ((p.absActive && o.abs) || (p.tcActive && o.tractionControl)) {
        c.fillStyle = "#ffc658";
        c.fillText(p.absActive && o.abs ? "ABS" : "TC", 51, 72);
      } else {
        c.lineWidth = 1.8;
        c.strokeStyle = c.fillStyle;
        c.beginPath();
        c.arc(50, 66, 7, -Math.PI / 2, Math.PI / 2);
        c.closePath();
        c.stroke();
        for (let i = -1; i <= 1; i++) c.fillRect(40, 65 + 4 * i, 7, 1.7);
      }
      if (Math.sin(t * 7) > 0) {
        c.fillStyle = "#78ffac";
        c.font = "16px sans-serif";
        if (signal === -1 || signal === 2) c.fillText("◀", -68, 54);
        if (signal > 0) c.fillText("▶", 68, 54);
      }
      c.restore();
    }
    if (rain) {
      const sweep = Math.abs(Math.sin(t * 3.9));
      c.save();
      if (inside) {
        c.beginPath();
        c.rect(0, 0, w, h * 0.693);
        if (o.mirror) {
          const a = w / h,
            size = Math.min(0.384 * h, 0.335 * w),
            mx = (a < 1.28 ? 0.779 : 0.439) * w,
            my = (a < 1.28 ? 0.147 : 0.191) * h;
          c.rect(mx - size * 0.53, my - size * 0.155, size * 1.06, size * 0.31);
        }
        c.clip("evenodd");
      }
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
      c.restore();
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
