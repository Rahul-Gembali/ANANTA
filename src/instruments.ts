import { avenues, avenuePath } from "./districts.ts";
import { clamp, nearest, rand, biome, routes } from "./drive.ts";
import { $, format } from "./ui";
export function instruments() {
  const el = $("#fx") as HTMLCanvasElement,
    ctx = el.getContext("2d"),
    map = ($("#map") as HTMLCanvasElement).getContext("2d");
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
    const rain = ["Rain", "Storm"].includes(weather),
      snow = weather === "Snow";
    if (!garage && o.display) {
      const label =
        road.id === 6 ? routes[biome(p.s, 6, road.seed)] : routes[road.id];
      if ($("#way").textContent !== label) $("#way").textContent = label;
      $("#kmh").textContent = String(Math.round(Math.abs(p.v) * 3.6)).padStart(
        3,
        "0",
      );
      $("#gear").textContent = p.gear < 0 ? "R" : p.v === 0 ? "N" : p.gear;
      $("#trip").textContent =
        (p.dist / 1000).toFixed(2) + " KM  ·  " + format(o.time);
      $("#speed u").style.width = clamp(p.rpm / 7800) * 100 + "%";
      $("#meters").textContent =
        Math.round(p.rpm) +
        " RPM   ·   " +
        Math.round(100 - p.damage * 100) +
        "% BODY";
      $("#status").textContent =
        (signal === -1 || signal === 2 ? "◀  " : "") +
        weather +
        (lights ? "  ·  LIGHTS" : "") +
        (signal > 0 ? "  ▶" : "") +
        (road.city
          ? Math.abs(p.x) < 9 && o.cityExit && Math.abs(p.s) > 192
            ? p.s > 0
              ? "  ·  HIGHWAY ↑"
              : "  ·  GRAND TOUR ↓"
            : ""
          : road.id === 6
            ? "  ·  GRAND TOUR"
            : "  ·  HWY");
      map.clearRect(0, 0, 300, 300);
      map.save();
      map.translate(150, 165);
      map.rotate(-p.yaw);
      map.strokeStyle = "#8593a2";
      map.lineWidth = 20;
      map.beginPath();
      if (road.city) {
        for (const [block, k] of avenues) {
          const [x, y] = block.split(",").map(Number);
          map.moveTo(x * 112 - p.x, p.s - y * 112 - (k > 0 ? 0 : 112));
          for (const [u, v] of avenuePath(k))
            map.lineTo(x * 112 + u - p.x, p.s - y * 112 - v);
        }
        for (let j = -2; j <= 2; j++) {
          let x = nearest(p.x) - p.x + j * 112,
            y = nearest(p.s) - p.s + j * 112;
          map.moveTo(x, -240);
          map.lineTo(x, 240);
          map.moveTo(-240, -y);
          map.lineTo(240, -y);
        }
      } else
        for (let j = -230; j <= 230; j += 5)
          map.lineTo(road.x(p.s + j) - p.x, -j);
      map.stroke();
      map.lineWidth = 4;
      map.strokeStyle = "#fff";
      map.stroke();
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
      c.fillText(Math.round(Math.abs(p.v) * 3.6) + " KM/H", x, h * 0.837);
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
    if (rain || snow) {
      let count = (low ? 160 : 490) * o.weatherIntensity * 0.0125;
      c.lineWidth = snow ? 3 : 1.1;
      c.strokeStyle = snow ? "#ffffffbc" : "#d1e7fa77";
      c.beginPath();
      const sweep = Math.abs(Math.sin(t * 3.9));
      for (let i = 0; i < count; i++) {
        let x = rand(i) * w,
          y =
            ((rand(i + 900) + t * (snow ? 0.14 : 1.25) * (1 + rand(i))) % 1) *
            h;
        if (
          inside &&
          (y > h * 0.696 ||
            (wipe &&
              rain &&
              y > h * (0.71 - sweep * 0.56) &&
              x > w * 0.11 &&
              x < w * 0.91))
        )
          continue;
        c.moveTo(x, y);
        c.lineTo(
          x + ((snow ? 1 : 3) * o.wind) / 18,
          y + (snow ? 2 : 16 + rand(i + 4) * 12),
        );
      }
      c.stroke();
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
      c.fillStyle = "rgba(245,93,39," + p.impact * 0.32 + ")";
      c.fillRect(0, 0, w, h);
    }
    if (!garage && p.damage > 0.1 && inside) {
      c.strokeStyle = "rgba(245,245,255,.42)";
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 0; i < 22; i++) {
        c.moveTo(0.76 * w, 0.28 * h);
        for (let j = 1; j < 6; j++)
          c.lineTo(
            w * 0.76 + j * 31 * Math.sin(i) * p.damage + rand(j + i) * 12,
            0.28 * h + j * 26 * Math.cos(i) * p.damage + rand(j - i) * 10,
          );
      }
      c.stroke();
    }
  }
  return frame;
}
