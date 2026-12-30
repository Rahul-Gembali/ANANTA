import { subdivisions } from "./contacts.ts";
import { cityExitAt, cityRecovery } from "./districts.ts";
import { fragments } from "./fragments";
import { skidMarks } from "./skids";
import { showers } from "./showers";
import { meter } from "./meter";
import { loadBotany } from "./botany";
import { lens } from "./lens";
import "./style.css";
import { paintProbe } from "./paint";
import { loadFleet } from "./fleetModels";
import { tyreSmoke } from "./smoke";

import { wetRoad } from "./rain";
import { ocean } from "./ocean";
import { loadAssets } from "./assets";
import { effects } from "./effects";
import { pollPad } from "./input";
import { sunCascades } from "./cascades";
import { updateSurfaces } from "./surfaceFX";
import { T, V, clean } from "./mesh";
import {
  Road,
  snowStrength,
  initial,
  clearImpact,
  drive,
  clamp,
  mix,
  nearest,
  defaults,
  cars,
  routes,
} from "./drive.ts";
import { vehicle } from "./car";
import { world } from "./world";
import { sky } from "./sky";
import { traffic } from "./traffic";
import { sound } from "./sound";
import { $, dialog, interfaceFor, notify, views } from "./ui";
import { instruments } from "./instruments";
const canvas = $("#view") as HTMLCanvasElement;
const saved = "ananta-arcade-1";
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}
const fresh = () => structuredClone(defaults);
const o = { ...fresh(), ...read(saved) } as typeof defaults;
if (!Array.isArray(o.paint) || !routes[o.route] || !cars[o.car])
  Object.assign(o, fresh());
const lastHighway = o.route === 3 ? 0 : o.route;
o.route = 3;
function migratePaint() {
  o.paint = cars.map((car, i) => (car.colors[o.paint[i]] ? o.paint[i] : 0));
}
migratePaint();
function persist(key = saved) {
  try {
    localStorage.setItem(key, JSON.stringify(o));
    return true;
  } catch {
    return false;
  }
}
const ui = interfaceFor(o),
  audio = sound(),
  drawHud = instruments();
const intro = $("#load");
const caption = $("#launch-caption");
const retry = $("#launch-retry");
retry.onclick = () => location.reload();
function stage(progress: number, label: string) {
  intro.style.setProperty("--progress", String(progress));
  caption.textContent = label;
}
function reveal() {
  if (intro.classList.contains("failed")) return;
  stage(1, "Ready");
  intro.classList.add("ready");
  const finish = () => {
    if (intro.classList.contains("ready")) intro.hidden = true;
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
  else window.setTimeout(finish, 680);
}
async function run() {
  stage(0.32, "Loading scenery");
  await Promise.all([loadAssets(), loadBotany()]);
  stage(0.52, "Preparing cars");
  await loadFleet();
  stage(0.68, "Starting graphics");
  // A shared TSL graph compiles to WGSL or GLSL on the WebGL 2 backend.
  const renderer = new T.WebGPURenderer({
    canvas,
    antialias: true,
    alpha: false,
    forceWebGL:
      new URLSearchParams(location.search).has("webgl") ||
      !(navigator as any).gpu,
  });
  await renderer.init();
  stage(0.82, "Building Ananta City");
  // Advance velocity history and offscreen passes once per game frame.
  renderer.frameAutoUpdate = false;
  const api = (renderer.backend as any).isWebGPUBackend ? "WebGPU" : "WebGL 2";
  let software = false;
  if (api === "WebGL 2") {
    const gl = renderer.getContext() as WebGL2RenderingContext,
      ext = gl.getExtension("WEBGL_debug_renderer_info");
    software =
      !!ext &&
      /swiftshader|llvmpipe|software/i.test(
        gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      );
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(46, 1, 0.044, 1200);
  cam.layers.enable(1);
  const probe = paintProbe(renderer, scene);
  const land = world(scene),
    atm = sky(scene, software),
    fleet = traffic(scene),
    fx = effects(scene),
    debris = fragments(scene),
    tracks = skidMarks(scene),
    smoke = tyreSmoke(scene);
  const drawOcean = ocean(scene, renderer, land.water, atm);
  const drops = showers(scene);
  const drawRain = wetRoad(scene, renderer, land.asphaltMat, atm);
  const compose = lens(renderer, scene, cam);
  const shadows = sunCascades(atm.sun, cam, renderer);
  let player = vehicle(o.car, o.paint[o.car]);
  scene.add(player.root);
  let road = new Road(0),
    p = initial(road),
    play = false,
    t = 0,
    view = 0,
    lightOverride = null,
    signal = 0,
    wipers = true,
    drag = 0,
    tilt = 0,
    zoom = 1,
    tiltAxis = 0,
    lastLook = 0;
  const held = new Set<string>(),
    fingers = new Map<number, { x: number; y: number }>(),
    touchKeys = new Map<number, string>();
  const touch = matchMedia("(pointer:coarse)").matches;
  let height = 0,
    width = 0,
    scale = 0,
    auto = software ? 1 : touch ? 1.55 : 1.32,
    low = false,
    frames = 0,
    sample = 0,
    first = true,
    acc = 0;
  let carAngle = 0,
    camYaw = p.yaw;
  let lastTime = performance.now();
  let exitRoute = lastHighway;
  let lastFrame = "";
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    persist();
    clear();
    if (play && !dialog.open) show("pause");
    notify("Graphics paused");
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lastFrame = "";
    notify("Graphics restored");
  });
  const down = (...keys) =>
    keys.some((k) => held.has(k) || Array.from(touchKeys.values()).includes(k));
  function clear() {
    held.clear();
    touchKeys.clear();
    fingers.clear();
    document
      .querySelectorAll(".pressed")
      .forEach((b) => b.classList.remove("pressed"));
  }
  function rebuild() {
    clean(player.root);
    player = vehicle(o.car, o.paint[o.car]);
    scene.add(player.root);
  }
  function resize() {
    let pixel = Math.min(
      Math.max(devicePixelRatio, 1) * (o.quality === "Ultra" ? 2.1 : 1.6),
      { Low: 0.85, Medium: 1.12, High: 1.55, Ultra: 2.1 }[o.quality] || auto,
      Math.sqrt(
        (o.quality === "Ultra"
          ? 8400000
          : o.quality === "High"
            ? 5800000
            : 4100000) /
          (innerWidth * innerHeight),
      ),
    );
    low =
      o.quality === "Low" ||
      (o.quality === "Auto" && (software || pixel <= 1.07));
    if (height === innerHeight && width === innerWidth && scale === pixel)
      return;
    width = innerWidth;
    height = innerHeight;
    scale = pixel;
    renderer.setPixelRatio(scale);
    renderer.setSize(width, height, false);
    cam.aspect = width / height;
    cam.updateProjectionMatrix();
  }
  function lookReset() {
    drag = tilt = 0;
    zoom = 1;
    lastLook = 0;
  }
  function changeCamera(n) {
    view = n % views.length;
    lookReset();
    notify(views[view]);
  }
  let startDistance = 0;
  function setMode(value, keep = false) {
    const old = p;
    play = value;
    if (play && o.route !== 3) exitRoute = o.route;
    road = new Road(play ? o.route : o.route === 3 ? 3 : 0, o.seed);
    p = initial(road);
    if (keep) {
      p.damage = old.damage;
      p.dents = old.dents;
      p.dist = old.dist;
    }
    startDistance = p.dist;
    land.reset();
    fleet.reset();
    fx.reset();
    debris.reset();
    tracks.reset();
    smoke.reset();
    clear();
    view = 0;
    camYaw = p.yaw;
    carAngle = !play && road.city ? 0.78 : 0;
    lookReset();
    lightOverride = null;
    signal = 0;
    wipers = true;
    acc = 0;
    ui.draw(play);
    $("#hint").style.opacity = "1";
    setTimeout(() => ($("#hint").style.opacity = "0"), 4500);
  }
  function show(page) {
    clear();
    audio.play(p, o, false, false, false, false);
    ui.show(page, play, api);
  }
  function recover() {
    fx.reset();
    debris.reset();
    tracks.reset();
    smoke.reset();
    const dist = p.dist,
      damage = p.damage,
      dents = p.dents;
    if (road.city) {
      p = Object.assign(initial(road), cityRecovery(p.x, p.s, p.yaw));
    } else p = initial(road, p.s);
    p.damage = damage;
    p.dents = dents;
    p.dist = dist;
    camYaw = p.yaw;
    lookReset();
    notify("Back on the road");
  }
  const weather = () =>
    o.weather === "Dynamic"
      ? ["Clear", "Fog", "Rain", "Storm", "Clear", "Snow"][
          Math.floor(t / 67) % 6
        ]
      : o.weather;
  const lightsOn = () =>
    lightOverride ??
    (o.autoLights &&
      (o.time < 6 ||
        o.time >= 18.4 ||
        ["Storm", "Fog", "Rain"].includes(weather())));
  function act(a) {
    lastFrame = "";
    audio.start();
    if (
      ["pause", "keys", "route", "settings", "weather", "views"].includes(a)
    ) {
      show(a);
      return;
    }
    if (dialog.open) dialog.close();
    if (a === "drive") setMode(true);
    if (a === "garage") {
      o.route = 3;
      setMode(false);
    }
    if (a === "prev" || a === "next") {
      o.car = (o.car + (a === "next" ? 1 : cars.length - 1)) % cars.length;
      rebuild();
    }
    if (a.startsWith("color")) {
      o.paint[o.car] = Number(a.slice(-1));
      player.paint.color.set(cars[o.car].colors[o.paint[o.car]]);
    }
    if (a.startsWith("setroute")) {
      o.route = Number(a.slice(-1));
      setMode(play, true);
    }
    if (a === "city") {
      o.route = 3;
      setMode(true, true);
      notify("Welcome to Ananta City");
    }
    if (a === "mist") {
      o.time = 6.6;
      o.weather = "Fog";
      o.clock = 0;
      o.fog = 15;
      o.volumetric = true;
    }
    if (a === "sunrise" || a === "sunset" || a === "rain") {
      o.time = a === "sunrise" ? 6.5 : a === "sunset" ? 17.7 : 0;
      o.clock = 0;
      o.weather = a === "rain" ? "Rain" : "Clear";
      o.fog = 0;
    }
    if (a === "horn") {
      held.add("KeyH");
      setTimeout(() => held.delete("KeyH"), 480);
    }
    if (a === "sound") {
      o.mute = !o.mute;
      notify(o.mute ? "Sound off" : "Sound on");
    }
    if (a === "full") {
      if (document.fullscreenElement)
        document
          .exitFullscreen()
          .catch(() => notify("Exit fullscreen unavailable"));
      else if (document.documentElement.requestFullscreen)
        document.documentElement
          .requestFullscreen()
          .catch(() => notify("Fullscreen unavailable"));
      else notify("Fullscreen unavailable");
    }
    if (a === "camera") changeCamera(view + 1);
    if (/^cam\d/.test(a)) changeCamera(Number(a.slice(-1)));
    if (a === "recover") recover();
    if (a === "repair") {
      p.damage = 0;
      p.dents = [];
      clearImpact(p);
      debris.reset();
      notify("Vehicle repaired");
    }
    if (a === "lights") {
      lightOverride = !lightsOn();
      notify(lightOverride ? "Lights on" : "Lights off");
    }
    if (a === "hazard" || a === "left" || a === "right") {
      let i = a === "hazard" ? 2 : a === "left" ? -1 : 1;
      signal = signal === i ? 0 : i;
    }
    if (a === "wiper") {
      wipers = !wipers;
      notify(wipers ? "Automatic wipers" : "Wipers off");
    }
    if (a === "hud") o.display = !o.display;
    if (a === "save")
      notify(
        persist(saved + "preset")
          ? "Drive preset saved"
          : "Storage unavailable",
      );
    if (a === "default" || a === "restore") {
      const next = a === "default" ? fresh() : read(saved + "preset");
      if (!next.paint) {
        notify("No saved preset");
        return;
      }
      Object.assign(o, next);
      migratePaint();
      rebuild();
      setMode(play);
      notify(a === "default" ? "Defaults restored" : "Preset applied");
    }
    ui.draw(play);
    persist();
  }
  document.addEventListener("fullscreenchange", () => ui.draw(play));
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
    if (b) act(b.dataset.act);
  });
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    act("close");
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) act("close");
  });
  dialog.addEventListener("input", (e) => {
    const field = e.target as HTMLInputElement,
      k = field.dataset.set;
    if (!k) return;
    o[k] =
      field.type === "checkbox"
        ? field.checked
        : field.type === "range"
          ? +field.value
          : field.value;
    if (k === "collisions" && !o.collisions) clearImpact(p);
    if (k === "solo" && o.solo) fleet.reset();
    if (k === "autoLights") lightOverride = null;
    const out = $("#out" + k);
    if (out)
      out.textContent =
        k === "time"
          ? String(Math.floor(o.time)).padStart(2, "0") +
            ":" +
            String(Math.floor(o.time * 60 + 0.00001) % 60).padStart(2, "0")
          : field.value;
    if (
      k === "steer" &&
      o.steer === "Tilt" &&
      (window as any).DeviceOrientationEvent?.requestPermission
    )
      (window as any).DeviceOrientationEvent.requestPermission().catch(() => {
        o.steer = "Buttons";
        persist();
      });
    ui.draw(play);
    persist();
  });
  window.addEventListener("deviceorientation", (e) => {
    tiltAxis = clamp(
      (innerWidth > innerHeight
        ? (screen.orientation?.angle === 270 ? -1 : 1) * e.beta
        : e.gamma) / 27,
      -1,
      1,
    );
  });
  window.addEventListener("keydown", (e) => {
    if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Tab") return;
    if (
      ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
        e.code,
      )
    )
      e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    const a = play
      ? {
          Escape: "pause",
          KeyP: "pause",
          KeyC: "camera",
          KeyR: "recover",
          KeyT: "repair",
          KeyJ: "city",
          KeyG: "garage",
          KeyF: "weather",
          KeyV: "wiper",
          KeyL: "lights",
          KeyX: "hazard",
          KeyQ: "left",
          KeyE: "right",
          KeyU: "hud",
          KeyM: "sound",
        }[e.code]
      : {
          Enter: "drive",
          ArrowLeft: "prev",
          ArrowRight: "next",
          KeyM: "sound",
        }[e.code];
    if (a) {
      e.preventDefault();
      act(a);
    }
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));
  window.addEventListener("blur", () => {
    clear();
    if (play && !dialog.open) show("pause");
  });
  window.addEventListener("pagehide", () => persist());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clear();
      if (play && !dialog.open) show("pause");
      persist();
    }
  });
  document.querySelectorAll<HTMLElement>("[data-key]").forEach((el) => {
    el.onpointerdown = (e) => {
      el.setPointerCapture(e.pointerId);
      touchKeys.set(e.pointerId, el.dataset.key);
      el.classList.add("pressed");
    };
    el.onlostpointercapture = (e) => {
      touchKeys.delete(e.pointerId);
      el.classList.remove("pressed");
    };
  });
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onlostpointercapture = (e) => fingers.delete(e.pointerId);
  canvas.onpointermove = (e) => {
    const a = fingers.get(e.pointerId);
    if (!a) return;
    let d = e.clientX - a.x,
      v = e.clientY - a.y;
    if (fingers.size > 1) {
      let b = Array.from(fingers.values()).find((n) => n !== a);
      zoom = clamp(
        zoom +
          (Math.hypot(a.x - b.x, a.y - b.y) -
            Math.hypot(e.clientX - b.x, e.clientY - b.y)) *
            0.004,
        0.62,
        1.5,
      );
    } else if (!play) carAngle += d * 0.009;
    else {
      drag += d * 0.007;
      tilt = clamp(tilt + v * 0.005, -0.27, 1.1);
      lastLook = t;
    }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onwheel = (e) => {
    zoom = clamp(zoom + e.deltaY * 0.00055, 0.62, 1.5);
  };
  const measure = meter();
  function frame(now: number) {
    measure(now, play && !dialog.open, o.stats);
    const pad = pollPad(act, play, dialog.open);
    if (
      !first &&
      (!play || dialog.open) &&
      width === innerWidth &&
      height === innerHeight &&
      lastFrame ===
        [
          play,
          o.route,
          view,
          o.car,
          o.paint[o.car],
          carAngle,
          width,
          height,
          scale,
          zoom,
          o.time,
          weather(),
          o.exposure,
          o.reflect,
          o.shadows,
          o.fog,
          o.bloom,
          o.aces,
          o.transmission,
          o.planar,
          o.roadMirror,
          o.wetness,
          o.weatherIntensity,
          o.volumetric,
          o.caustics,
          o.flakes,
          o.parallax,
          o.cascades,
          o.smoke,
          o.heat,
          o.rays,
          o.blur,
          o.solo,
          o.clouds,
          o.quality,
        ].join(",")
    ) {
      lastTime = now;
      requestAnimationFrame(frame);
      return;
    }
    const dt = clamp((now - lastTime) / 1000, 0, 0.115);
    lastTime = now;
    const active = play && !dialog.open;
    if (active) {
      frames++;
      sample += Math.min(1, dt);
      if (sample > 3) {
        if (o.quality === "Auto") {
          let fps = frames / sample;
          auto = clamp(
            auto + (fps < 26 ? -0.1 : fps > 38 ? 0.06 : 0),
            1,
            touch ? 1.6 : 1.45,
          );
        }
        frames = sample = 0;
      }
    }
    resize();
    const w = weather(),
      snow = play ? snowStrength(p.s, road.id, road.seed) : 0,
      mode = {
        ...o,
        weather: w,
        alpine: Math.round(snow * 8) / 8,
        flurry: w === "Clear" && o.mountainSnow ? snow : 0,
        mobile: touch,
        cascades: o.cascades && !(touch && o.quality === "Auto"),
        shadows: o.shadows && !low,
      };
    const input = {
      gas: +down("KeyW", "ArrowUp", "KeyI") || pad.gas,
      brake: +down("KeyS", "ArrowDown", "KeyK") || pad.brake,
      hand: down("Space") || pad.hand,
      turn:
        +down("KeyD", "ArrowRight") - +down("KeyA", "ArrowLeft") ||
        pad.turn ||
        (o.steer === "Tilt" ? tiltAxis : 0),
    };
    if (active) {
      t += dt;
      acc += dt;
      o.time = (o.time + (dt * o.clock) / 3600) % 24;
      while (acc >= 1 / 100) {
        const steps = subdivisions(p, fleet.fleet, mode.collisions),
          delta = 0.01 / steps;
        for (let k = 0; k < steps; k++) {
          drive(p, road, mode, input, delta);
          fleet.step(p, road, mode, delta, t - acc + (k + 1) * delta);
        }
        tracks.sample(p, 0.01, w === "Rain" || w === "Storm", road, o.car);
        acc -= 0.01;
        if (road.city && o.cityExit && cityExitAt(p.x, p.s, exitRoute) >= 0) {
          const speed = Math.abs(p.v);
          o.route = cityExitAt(p.x, p.s, exitRoute);
          const keys = [...held],
            touch = [...touchKeys];
          setMode(true, true);
          keys.forEach((k) => held.add(k));
          touch.forEach(([id, key]) => touchKeys.set(id, key));
          p.v = Math.min(26, speed);
          notify("City exit · " + routes[o.route]);
          persist();
          break;
        }
      }
      if (o.orbitReset && view !== 6 && t - lastLook > 2 && !fingers.size) {
        drag *= Math.exp(-dt * 3);
        tilt *= Math.exp(-dt * 3);
      }
    }
    const ox = nearest(p.x, 500),
      os = nearest(p.s, 500);
    land.stream(road, p.x, p.s, ox, os, !play, low, mode, t);
    if (play) fleet.draw(road, ox, os, lightsOn(), p);
    atm.draw(mode, !play);
    renderer.toneMapping = o.aces ? T.ACESFilmicToneMapping : T.NoToneMapping;
    renderer.toneMappingExposure = 1.08;
    const pos = V(play ? p.x - ox : 0, play ? road.y(p.s) : 0, os - p.s);
    player.root.position.copy(pos);
    player.root.rotation.order = "YXZ";
    player.root.rotation.y = play ? -p.yaw : carAngle;
    player.root.rotation.x = play ? p.grade : 0;
    player.root.rotation.z = play ? p.bank : 0;
    const which = down("KeyB") ? 4 : view,
      inside = play && (which === 1 || which === 5);
    const lights = lightsOn();

    debris.update(
      p,
      road,
      o.car,
      active ? dt : 0,
      ox,
      os,
      play && o.damage && o.collisions,
    );
    if (active) tracks.draw(ox, os);
    if (active) fx.update(p, road, dt, ox, os, w, lights);
    player.update(
      p,
      p.braking > 0.035,
      play ? lights : true,
      Math.sin(t * 7) > 0 ? signal : 0,
      inside,
      low && !play,
      o.damage && o.collisions,
    );
    audio.play(p, mode, input.gas, inside, down("KeyH"), active, fleet.fleet);
    if (!play) {
      const tall = width / height < 1.02;
      cam.fov = tall ? 43 : 33;
      const dist = tall
        ? (6.94 / (width / height)) * zoom
        : Math.max(7.97, 13.68 / (width / height)) * zoom;
      cam.position.set(0.71 * dist, 1.21 + dist * 0.073, -0.704 * dist);
      if (road.city) cam.position.set(0.036 * dist, 1.09 + dist * 0.038, -dist);
      cam.lookAt(0, 0.758, 0);
      cam.setViewOffset(
        width,
        height,
        tall ? 0 : -width * 0.111,
        tall ? -height * (width > 740 ? 0.105 : 0.004) : -height * 0.003,
        width,
        height,
      );
    } else {
      if (cam.view?.enabled) cam.clearViewOffset();
      cam.fov = o.fov + Math.min(8, Math.abs(p.v) * 0.11);
      // Keep the road in sight while the rear swings across the chase view.
      const follow =
        p.yaw +
        (which === 0
          ? p.drift * 0.7 * Math.atan2(p.side, Math.max(3, p.v))
          : 0);
      camYaw +=
        Math.atan2(Math.sin(follow - camYaw), Math.cos(follow - camYaw)) *
        (1 - Math.exp(-dt * 8));
      // Frame the plaza on the first approach, then blend back to the
      // driver's heading as the car rolls away. No steering input changes.
      const approach =
        road.city && which === 0 ? clamp(1 - (p.dist - startDistance) / 16) : 0;
      const framing = approach * approach * (3 - 2 * approach);
      const portrait = clamp((1.16 - cam.aspect) * 1.6);
      cam.fov += framing * (11 + portrait * 8);
      const orbit = [0, 6, 7, 8].includes(which),
        a =
          (orbit ? camYaw : p.yaw) +
          framing * 0.038 +
          (which === 6 ? 0.85 : which === 7 ? 0.94 * Math.sin(t * 0.32) : 0) +
          drag;
      const dir = V(Math.sin(a), 0, -Math.cos(a)),
        side = V(Math.cos(a), 0, Math.sin(a));
      const offset = (right, up, forward) =>
        pos
          .clone()
          .addScaledVector(side, right)
          .addScaledVector(dir, forward)
          .add(V(0, up, 0));
      let dest;
      if (orbit) {
        const d = (which === 8 ? 14 : which === 7 ? 10 : o.camDist) * zoom,
          h = which === 8 ? 14 : which === 7 ? 1.5 : 2.5;
        const angle = clamp(tilt, -0.18, 1.3);
        cam.position.copy(
          offset(
            0,
            Math.max(
              1,
              h + d * Math.sin(angle) - d * road.pitch(p.s) * Math.cos(a),
            ),
            -d * Math.cos(angle),
          ),
        );
        dest = offset(
          0,
          0.88 + framing * (1.82 - portrait * 1.28),
          which === 6 || which === 7 ? 0 : 4,
        );
      } else {
        let [right, y, z] = {
          1: [0.38, 1.19, -0.05],
          2: [0, 1.11, 1.16],
          3: [0, 0.44, 2.5],
          4: [0, 1.24, -2.45],
          5: [-0.39, 1.22, -0.09],
          9: [1.22, 0.44, 0.46],
        }[which];
        cam.position.copy(
          V(right, y + (o.car === 2 ? 0.16 : 0), -z)
            .applyQuaternion(player.root.quaternion)
            .add(pos),
        );
        dest = cam.position
          .clone()
          .addScaledVector(dir, which === 4 ? -1 : 1)
          .add(
            V(
              0,
              Math.sin(tilt) +
                road.pitch(p.s) * Math.cos(a) * (which === 4 ? -1 : 1) -
                0.047,
              0,
            ),
          );
        cam.fov *= zoom;
      }
      cam.position.y = Math.max(
        cam.position.y,
        road.y(os - cam.position.z) + 0.255,
      );
      cam.position.y +=
        (p.impact * 0.11 + Math.min(0.009, Math.abs(p.v) * 0.00013)) *
        Math.sin(t * 91) *
        o.shake *
        0.02;
      cam.lookAt(dest);
      if (orbit && width / height < 1) cam.fov = clamp(cam.fov + 13, 50, 102);
    }
    cam.updateProjectionMatrix();
    atm.follow(cam, pos);
    for (let k of ["#navigation", "#status", "#speed"])
      $(k).hidden = !o.display;
    drawHud(
      p,
      o,
      road,
      t,
      which,
      mode.flurry > 0 && o.weatherIntensity > 0 ? "Flurries" : w,
      lights,
      signal,
      !play,
      wipers,
      low,
    );
    const sig = [
      play,
      o.route,
      which,
      o.car,
      o.paint[o.car],
      carAngle,
      width,
      height,
      scale,
      zoom,
      o.time,
      w,
      o.exposure,
      o.reflect,
      o.shadows,
      o.fog,
      o.bloom,
      o.aces,
      o.transmission,
      o.planar,
      o.roadMirror,
      o.wetness,
      o.weatherIntensity,
      o.mountainSnow,
      o.volumetric,
      o.caustics,
      o.flakes,
      o.parallax,
      o.cascades,
      o.smoke,
      o.heat,
      o.rays,
      o.blur,
      o.solo,
      o.clouds,
      o.quality,
    ].join(",");
    if (first || active || lastFrame !== sig) {
      renderer.updateFrame(dt);
      const refreshSun = shadows(mode, land.revision, ox, os);
      smoke.update(p, road, active ? dt : 0, ox, os, mode, input, atm, low);
      updateSurfaces(atm, mode, low);
      land.light(cam, atm, mode);
      drawRain(cam, pos, road, p.s, ox, os, t, mode, low, !play);
      probe(player, mode, atm, play, t, low, road.id);

      drawOcean(cam, pos, road, p.s, ox, os, t, mode, low, !play);
      drops(cam, p, mode, t, active ? dt : 0, ox, os, low, inside, lights);
      refreshSun?.();
      compose(p, player, atm, mode, t, dt, play, low, ox, os, which, lights);
      lastFrame = sig;
    }
    if (first) {
      reveal();
      first = false;
    }
    requestAnimationFrame(frame);
  }
  setMode(false);
  stage(0.92, "Preparing the garage");
  if (import.meta.env.DEV)
    (window as any).inspectDrive = () => ({
      p,
      api,
      road,
      play,
      view,
      cam,
      land,
      fleet,
      renderer,
      scene,
    });
  requestAnimationFrame(frame);
}
function fail(msg) {
  intro.hidden = false;
  intro.classList.remove("ready");
  intro.classList.add("failed");
  retry.hidden = false;
  caption.textContent =
    "Graphics could not start. Enable hardware acceleration or try a recent browser. " +
    String(msg).slice(0, 170);
}
window.addEventListener("error", (e) => {
  if (!$("#load").hidden) fail(e.message);
});
run().catch((e) => {
  console.error(e);
  fail(e.message);
});
