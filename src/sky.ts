import { peaks } from "./alpine";
import { img } from "./assets";
import { T, canvas, tex, place, basic, V } from "./mesh";
import { random, clamp, mix } from "./drive.ts";
const palette = [
  ["#070e22", "#203359", "#6e7298", "#e7f8ff", "#323c61"],
  ["#26447a", "#a87894", "#ff9968", "#fff7c6", "#e77251"],
  ["#2b6596", "#77badd", "#ffefcc", "#ffffed", "#d3e3db"],
  ["#244d86", "#839fc6", "#ffb383", "#fff8c2", "#f78048"],
  ["#0f1c41", "#543b6b", "#ed7872", "#ffaf82", "#994054"],
];
const C = (x: string) => new T.Color(x);
const css = (c: T.Color) => c.getStyle();
export function sky(scene: T.Scene, software = false) {
  const sun = new T.DirectionalLight(0xffdeb0, 2.7),
    ambient = new T.HemisphereLight(0xe1edff, 0xffccac, 1.28);
  scene.add(sun, sun.target, ambient);
  const c = canvas(3072, 1024, () => {}),
    map = tex(c);
  map.anisotropy = 1;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const pano = new T.SphereGeometry(760, 88, 48);
  // sphere x=-cos(u), z=sin(u), sun in the west
  const sky = place(
    scene,
    pano,
    basic(0xffffff, {
      map,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sky.renderOrder = -2;
  const fog = new T.FogExp2(0xf5ba8a, 0.003);
  scene.fog = fog;
  const reflection = canvas(1024, 512, (ctx) => {
    let g = ctx.createLinearGradient(0, 0, 0, 512);
    for (let [t, v] of [
      [0, "#4d678f"],
      [0.27, "#d6e6ff"],
      [0.42, "#fef6e9"],
      [0.49, "#ffe2bb"],
      [0.5, "#25212a"],
      [0.58, "#343440"],
      [1, "#100f16"],
    ] as const)
      g.addColorStop(t, v);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);
    let r = random(54);
    for (let j = 0; j < 86; j++) {
      ctx.fillStyle = j % 4 ? "#172437" : "white";
      ctx.fillRect(r() * 1024, 241 - r() * 39, 6 + r() * 24, 53);
    }
    ctx.fillStyle = "#fff";
    ctx.fillRect(73, 117, 149, 43);
    ctx.fillRect(486, 168, 236, 8);
    ctx.fillRect(774, 60, 63, 139);
  });
  const env = tex(
    canvas(1024, 512, (ctx) => {
      ctx.scale(2, 2);
      ctx.drawImage(reflection, 0, 0, 512, 256);
      ctx.drawImage(
        img("kloofendal_48d_partly_cloudy_puresky"),
        0,
        0,
        2048,
        927,
        0,
        0,
        512,
        116,
      );
    }),
  );
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  const solar = V();
  let prev = "",
    night = false,
    light = 1;
  function draw(o, garage = false) {
    let t = o.time,
      rainy = ["Rain", "Storm", "Snow", "Fog"].includes(o.weather);
    const sig = [
      Math.round(t * 18),
      o.weather,
      o.alpine,
      o.fog,
      garage,
      o.reflect,
      o.shadows,
      o.exposure,
      o.bloom,
      o.quality,
    ].join();
    if (sig === prev) return { night, light };
    prev = sig;
    const hours = [0, 5, 6, 8, 15.5, 17.8, 18.75, 19.8, 24],
      modes = [0, 0, 1, 2, 2, 3, 4, 0, 0];
    let n = 1;
    while (t > hours[n] && n < hours.length - 1) n++;
    let f = (t - hours[n - 1]) / (hours[n] - hours[n - 1]),
      pal = palette[modes[n - 1]].map((h, i) =>
        C(h).lerp(C(palette[modes[n]][i]), f),
      );
    light = clamp(Math.sin(((t - 5.6) / 13.6) * Math.PI) * 2.8);
    night = t < 5.8 || t >= 18.85;
    if (rainy)
      pal = pal.map((a, i) =>
        a.lerp(
          C(
            ["#26364c", "#708196", "#b9c3ca", "#eff0e4", "#8195a9"][i],
          ).multiplyScalar(0.22 + 0.76 * light),
          o.weather === "Storm" ? 0.94 : 0.78,
        ),
      );
    if (o.alpine && !night) {
      const snowSky = ["#263e6a", "#78abc9", "#d8e4e9", "#f9fbff", "#96bddb"];
      pal = pal.map((tone, i) =>
        tone.lerp(
          C(snowSky[i]).multiplyScalar(0.25 + 0.75 * light),
          0.57 * o.alpine,
        ),
      );
    }
    let ctx = c.getContext("2d"),
      rand = random(17256);
    const Y = (el: number) => 512 - (el / Math.PI) * 1024,
      az = 0.258 + 0.534 * clamp((t - 6) / 12),
      el =
        garage && t > 17 && t < 18.5
          ? 0.059
          : night
            ? 0.3
            : Math.max(0.012, Math.sin(((t - 5.91) / 12.56) * Math.PI) * 0.675);
    solar.set(
      -Math.cos(az * Math.PI * 2) * Math.cos(el),
      Math.sin(el),
      Math.sin(az * Math.PI * 2) * Math.cos(el),
    );
    let x = az * c.width,
      y = Y(el);
    let g = ctx.createLinearGradient(0, 125, 0, 537);
    for (let [i, j] of [
      [0, 0],
      [0.47, 0],
      [0.78, 1],
      [0.96, 2],
      [1, 4],
    ])
      g.addColorStop(i, css(pal[j]));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 3072, 1024);
    if (!night) {
      const dusk = t > 16.5 || t < 7.8;
      ctx.save();
      ctx.globalCompositeOperation = dusk ? "soft-light" : "source-over";
      ctx.globalAlpha = rainy ? 0.43 : dusk ? 0.94 : 0.9;
      const photo = img(
        dusk
          ? "belfast_sunset_puresky"
          : "kloofendal_48d_partly_cloudy_puresky",
      );
      ctx.drawImage(photo, -1477, 0, 3072, 1024);
      ctx.drawImage(photo, 1595, 0, 3072, 1024);
      ctx.restore();
    }
    if (night)
      for (let i = 0; i < 1300; i++) {
        ctx.fillStyle = "rgba(255,255,252," + rand() * 0.8 + ")";
        ctx.fillRect(rand() * 3072, rand() * 490, 1.3, 1.3);
      }
    function glow(x, y, R, co) {
      let gr = ctx.createRadialGradient(x, y, 0, x, y, R);
      co.forEach((k, i) => gr.addColorStop(i / (co.length - 1), k));
      ctx.fillStyle = gr;
      ctx.fillRect(x - R, y - R, R * 2, R * 2);
    }
    if (!rainy) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      if (o.bloom) {
        glow(
          x,
          y,
          night ? 76 : 320,
          night
            ? ["#a9ccff8a", "#6997f700"]
            : ["#ffbc5d", "#ec6a354f", "#ff733600"],
        );
        glow(x, y, 71, ["#ffc56c", "#ffa12870", "#ff982100"]);
      }
      ctx.restore();
      ctx.fillStyle = night ? "#dae9ff" : "#fffce3";
      ctx.beginPath();
      ctx.ellipse(
        x,
        y,
        (night ? 8 : 13) * 1.52,
        night ? 8 : 13,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    for (let i = 0; i < 16; i++) {
      let cx = rand() * 3072,
        cy = 340 + rand() * 161,
        sz = (0.2 + rand()) * (rainy ? 2 : 1);
      ctx.fillStyle = night ? "#28253e22" : rainy ? "#3947661c" : "#ffdcb422";
      for (let j = 0; j < 15; j++) {
        ctx.beginPath();
        ctx.ellipse(
          cx + (rand() - 0.5) * 163 * sz,
          cy + (rand() - 0.5) * 11 * sz,
          rand() * 68 * sz,
          rand() * 3.2 * sz,
          -0.046,
          0,
          7,
        );
        ctx.fill();
      }
    }
    if (o.alpine) {
      ctx.save();
      ctx.globalAlpha =
        o.alpine * (rainy ? 0.56 : 0.84) * (0.27 + 0.73 * light);
      ctx.drawImage(peaks(), 0, 397, 3072, 139);
      ctx.restore();
    }
    // distant mountain silhouettes at different depths
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(0, 536);
      let h = 0;
      for (let j = 0; j <= 3072; j++) {
        h = 0.93 * h + (rand() - 0.5) * 1.9;
        let m =
          (0.5 + 0.5 * Math.cos((((j - x) * Math.PI * 2) / 3072) * 6)) ** 5;
        let y =
          487 +
          k * 7 +
          Math.sin(j * 0.022 + k * 12) * 17 +
          Math.sin(j * 0.056 + k * 3) * 5 +
          h +
          2 * Math.cos(j * 0.21 + k);
        ctx.lineTo(j, Math.min(526, y + m * 39));
      }
      ctx.lineTo(3072, 540);
      ctx.fillStyle = css(
        pal[2].clone().lerp(C(night ? "#11172a" : "#263352"), 0.46 + 0.13 * k),
      );
      ctx.fill();
    }
    ctx.fillStyle = css(pal[1]);
    ctx.fillRect(0, 529, 3072, 495);
    map.needsUpdate = true;
    fog.color.copy(pal[2]).lerp(pal[1], 0.46);
    fog.density =
      (o.weather === "Fog"
        ? 0.0135
        : o.weather === "Storm"
          ? 0.008
          : rainy
            ? 0.005
            : garage
              ? 0.0036
              : 0.0041) +
      o.fog * 0.00015;
    const e = o.exposure * 0.01;
    sun.color.copy(night ? C("#acccff") : pal[3]).lerp(pal[2], 0.29);
    sun.intensity = (rainy ? 0.98 : night ? 0.38 : 3.26) * e;
    ambient.color.copy(pal[1]).lerp(C("#fffafa"), 0.52);
    ambient.groundColor.set(night ? 0x43466a : 0xd0af9a);
    ambient.intensity = (night ? 0.59 : rainy ? 1.36 : 1.55) * e;
    scene.environmentIntensity =
      (night ? 0.35 : rainy ? 0.78 : 1.16) * (o.reflect ? 1 : 0.17) * e;
    sun.castShadow = o.shadows && !night && !rainy;
    const resolution = ["Ultra", "High"].includes(o.quality) ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== resolution) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(resolution, resolution);
    }
    Object.assign(sun.shadow.camera, {
      left: -27,
      right: 27,
      top: 27,
      bottom: -27,
      near: 0.4,
      far: 150,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.radius = 2.4;
    sun.shadow.bias = -0.00034;
    sun.shadow.normalBias = 0.025;
    return { night, light };
  }
  function follow(cam: T.Camera, target: T.Vector3) {
    sky.position.copy(cam.position);
    sun.position.copy(target).addScaledVector(solar, 68);
    sun.target.position.copy(target);
  }
  return { draw, follow, sun, fog };
}
