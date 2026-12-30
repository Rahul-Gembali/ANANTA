import { icon } from "./icons";
import { cars, routes, defaults, clamp } from "./drive.ts";
export const $ = (selector: string) =>
  document.querySelector<HTMLElement>(selector);
export const dialog = $("dialog") as HTMLDialogElement;
export const format = (t) =>
  String(Math.floor(t) % 24).padStart(2, "0") +
  ":" +
  String(Math.floor(t * 60 + 0.00001) % 60).padStart(2, "0");
const desc = [
  "Sea cliffs, palms and open highway",
  "High passes, cut rock and tunnels",
  "Tree-lined roads through the hills",
  "Heritage boulevard, Jaipur markets and outer ring road",
  "Golden dunes and wide skies",
  "Snowfields and alpine pines",
  "A continuous tour through five landscapes",
];
const names = [
  "coast",
  "mountain",
  "mountain",
  "city",
  "sunset",
  "mountain",
  "map",
];
const button = (a, i, t) =>
  '<button data-act="' +
  a +
  '" title="' +
  t +
  '" aria-label="' +
  t +
  '">' +
  icon(i) +
  "</button>";
let noticeTimer;
export function notify(str) {
  $("#notice").textContent = str;
  $("#notice").style.opacity = "1";
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("#notice").style.opacity = "0"), 2000);
}
export function interfaceFor(o: typeof defaults) {
  $("[data-act=prev]").innerHTML = icon("left");
  $("[data-act=next]").innerHTML = icon("right");
  $("[data-act=drive]").innerHTML = "Start drive" + icon("arrow");
  $("#turn").innerHTML =
    '<button aria-label="Steer left" data-key="KeyA">' +
    icon("left") +
    '</button><button aria-label="Steer right" data-key="KeyD">' +
    icon("right") +
    "</button>";
  $("#pedal").innerHTML =
    '<button data-key="Space">E-BRK</button><button data-key="KeyS">BRAKE</button><button data-key="KeyW">GAS</button>';
  function draw(play) {
    const car = cars[o.car];
    $("#garage").hidden = play;
    $("#hud").hidden = !play;
    document.body.classList.toggle("play", play);
    document.body.style.setProperty("--size", String(o.touchSize / 100));
    $("#type").textContent = car.type;
    $("#index").textContent = "0" + (o.car + 1) + " / 0" + cars.length;
    $("#car").textContent = car.name;
    $("#specs").innerHTML = [
      [car.speed, "km/h"],
      [car.power, "HP"],
      [car.launch + "s", "0–100 km/h"],
    ]
      .map(
        ([v, s]) => "<div><span>" + v + "</span><small>" + s + "</small></div>",
      )
      .join("");
    $("#switch>div").innerHTML = cars
      .map((_, i) => '<i class="' + (i === o.car ? "on" : "") + '"></i>')
      .join("");
    $("#colors").innerHTML = car.colors
      .map(
        (c, i) =>
          '<button data-act="color' +
          i +
          '" aria-label="Paint ' +
          (i + 1) +
          '" aria-pressed="' +
          (i === o.paint[o.car]) +
          '" style="--paint:' +
          c +
          '"></button>',
      )
      .join("");
    $("nav").innerHTML = play
      ? button("route", "map", "Switch route") +
        button("weather", "sunset", "Weather and time") +
        button("camera", "camera", "Change camera") +
        button("recover", "reset", "Recover") +
        button("settings", "settings", "Drive settings") +
        button(
          "full",
          "full",
          document.fullscreenElement ? "Exit fullscreen" : "Fullscreen",
        ) +
        button("pause", "pause", "Pause")
      : button("keys", "keys", "Controls") +
        button("sound", o.mute ? "mute" : "sound", "Toggle sound") +
        button("settings", "settings", "Settings") +
        button("full", "full", "Fullscreen");
    const card = (a, k, t, v) =>
      ($("[data-act=" + a + "]").innerHTML =
        icon(k) +
        "<span><small>" +
        t +
        "</small>" +
        v +
        "</span>" +
        icon("right"));
    if (!play) {
      card("route", names[o.route], "Route", routes[o.route]);
      card(
        "weather",
        "sunset",
        "Conditions",
        o.weather + " · " + format(o.time),
      );
    }
    $("#way").textContent = routes[o.route];
  }
  const row = (label, k, values = null, min = 0, max = 100, step = 1) => {
    let input = values
      ? '<select data-set="' +
        k +
        '">' +
        values
          .map(
            (v) =>
              "<option " +
              (o[k] === v ? "selected" : "") +
              ">" +
              v +
              "</option>",
          )
          .join("") +
        "</select>"
      : typeof o[k] === "boolean"
        ? '<input type="checkbox" data-set="' +
          k +
          '" ' +
          (o[k] ? "checked" : "") +
          ">"
        : '<b id="out' +
          k +
          '">' +
          (k === "time" ? format(o[k]) : o[k]) +
          '</b><input data-set="' +
          k +
          '" type="range" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '" value="' +
          o[k] +
          '">';
    return "<label>" + label + input + "</label>";
  };
  function show(page, play, api = "") {
    const titles = {
      route: "Choose route",
      weather: "Conditions",
      keys: "Controls",
      settings: "Settings",
      pause: "Drive paused",
      views: "Cameras",
    };
    const b = (a, t, k = "") =>
      '<button data-act="' + a + '" class="' + k + '">' + t + "</button>";
    let html =
      "<header>" +
      titles[page] +
      button("close", "close", "Close") +
      "</header>";
    if (page === "pause")
      html +=
        b("close", "Resume drive " + icon("arrow"), "primary") +
        b("views", "Camera views") +
        b("settings", "Drive settings") +
        b("keys", "Controls") +
        b("weather", "Time & weather") +
        b("repair", "Repair vehicle") +
        b("lights", "Toggle headlights") +
        b("horn", "Horn") +
        b("wiper", "Toggle automatic wipers") +
        b("hazard", "Toggle hazards") +
        b("hud", "Toggle instruments") +
        b("city", "Return to city") +
        b("garage", "Back to garage");
    if (page === "views") html += views.map((v, i) => b("cam" + i, v)).join("");
    if (page === "route")
      html +=
        routes
          .map((v, i) =>
            b(
              "setroute" + i,
              icon(names[i]) +
                "<div>" +
                v +
                "<small>" +
                desc[i] +
                "</small></div>" +
                (o.route === i ? "<b>✓</b>" : ""),
              "choice " + (o.route === i ? "current" : ""),
            ),
          )
          .join("") +
        row("Highway seed", "seed", null, 1, 999, 1) +
        "<p>Choose a route to apply its seed. Changing routes resets your position. Your vehicle, paint and preferences stay with you.</p>";
    if (page === "weather")
      html +=
        row("Time of day", "time", null, 0, 23.99, 0.01) +
        row("Clock speed ×", "clock", null, 0, 240, 1) +
        "<p>Set speed to zero to freeze time. At 240×, one day takes six minutes.</p>" +
        row("Weather", "weather", [
          "Clear",
          "Fog",
          "Rain",
          "Storm",
          "Snow",
          "Dynamic",
        ]) +
        row("Precipitation", "weatherIntensity") +
        row("Snow Pass flurries", "mountainSnow") +
        row("Wind", "wind") +
        row("Road wetness", "wetness") +
        row("Mist density", "fog") +
        row("Road grip follows weather", "grip") +
        b("sunrise", "Golden morning") +
        b("mist", "Misty dawn") +
        b("sunset", "Coastal sunset") +
        b("rain", "Midnight rain") +
        b("close", "Apply", "primary");
    if (page === "settings")
      html +=
        row("Solo drive · only my car", "solo") +
        row("Performance meter", "stats") +
        "<h4>Driving</h4>" +
        row("Handling", "physics", ["Arcade", "Semi-realistic"]) +
        row("Brake + turn to drift", "brakeDrift") +
        row("Anti-lock brakes · ABS", "abs") +
        row("Traction control", "tractionControl") +
        row("Steering response", "steerSpeed") +
        row("Highway & ring assist", "assist") +
        row("Slow for bends", "bendAssist") +
        "<p>With steering assist on, release the steering controls to follow highway bends. Slow for bends also adjusts speed to available grip. Steer to take over.</p>" +
        row("Traffic density", "traffic", null, 0, 10) +
        row("Traffic speed km/h", "trafficSpeed", null, 30, 120) +
        row("Auto highway exits", "cityExit") +
        row("Crash physics", "collisions") +
        row("Vehicle damage", "damage") +
        "<p>Crash physics off lets you drive through traffic. Road edges still keep you on the route. Turn off vehicle damage to hide dents and prevent new ones. Repair clears existing damage.</p>" +
        row("Automatic lights", "autoLights") +
        row("Touch control size", "touchSize", null, 75, 110) +
        row("Steering input", "steer", ["Buttons", "Tilt"]) +
        "<h4>Camera</h4>" +
        row("Field of view", "fov", null, 43, 90) +
        row("Chase distance", "camDist", null, 4, 11, 0.1) +
        row("Camera shake", "shake") +
        row("Recenter view", "orbitReset") +
        "<h4>Graphics · " +
        api +
        "</h4>" +
        row("Quality", "quality", ["Auto", "Low", "Medium", "High", "Ultra"]) +
        row("Soft sun shadows", "shadows") +
        row("ACES filmic tone mapping", "aces") +
        row("Volumetric clouds", "clouds") +
        row("Volumetric fog", "volumetric") +
        row("Wet road reflections", "roadMirror") +
        row("Coastal reflections", "planar") +
        row("Leaf translucency", "transmission") +
        row("Water caustics", "caustics") +
        row("Paint reflections", "reflect") +
        row("Metallic paint flakes", "flakes") +
        row("Road parallax", "parallax") +
        row("Cascaded shadows", "cascades") +
        row("Tyre smoke", "smoke") +
        row("Exhaust heat haze", "heat") +
        row("Sun shafts", "rays") +
        row("Motion blur", "blur") +
        "<p>Low skips road parallax, shadows, heat haze, sun shafts and motion blur. High and Ultra reflect nearby buildings and traffic in the car. Ultra supports up to 8.4 megapixels.</p>" +
        row("Sun glow", "bloom") +
        row("Exposure", "exposure", null, 55, 145) +
        "<h4>Sound</h4>" +
        row("Master", "volume") +
        row("Engine", "volumeMotor") +
        row("Ambience", "volumeWorld") +
        row("Tires", "volumeTyre") +
        row("Impacts and scrapes", "volumeCrash") +
        row("Mute", "mute") +
        "<h4>Drive preset</h4>" +
        b("save", "Save current preset") +
        b("restore", "Load saved preset") +
        b("default", "Reset preferences") +
        `<h4>Asset credits</h4><p>Vayu GT adapts <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" target="_blank" rel="noopener">Car Concept</a> by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Simplified body with replacement materials and wheels. Two sports cars and six traffic models come from Mint. Temple wheels use a cropped <a href="https://commons.wikimedia.org/wiki/File:Konark_Sun_Temple_Wheel.jpg" target="_blank" rel="noopener">Konark photograph</a> by Amartyabag, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. Scenery uses Poly Haven assets. <a href="https://github.com/Rahul-Gembali/ananta-arcade/blob/main/ASSETS.md" target="_blank" rel="noopener">Full credits</a></p>` +
        b("close", "Done", "primary");
    if (page === "keys")
      html +=
        [
          ["Accelerate / reverse", "W S / ↑ ↓"],
          ["Steer", "A D / ← →"],
          ["Handbrake", "Space"],
          ["Look around / zoom", "Drag / scroll"],
          ["Camera / look back", "C / hold B"],
          ["Headlights / wipers", "L / V"],
          ["Indicators / hazards", "Q E / X"],
          ["Horn / sound", "H / M"],
          ["Recover / repair", "R / T"],
          ["Time & weather", "F"],
          ["City / garage", "J / G"],
          ["Instruments", "U"],
          ["Pause / resume", "Esc / P"],
        ]
          .map(
            (v) =>
              '<div class="keys">' + v[0] + "<kbd>" + v[1] + "</kbd></div>",
          )
          .join("") +
        "<p>At 30 km/h or faster, steer and tap BRAKE to drift. Switch to GAS to hold the slide, or steer the other way to straighten. E-BRK gives a sharper slide.</p><p>On touchscreens, hold GAS or BRAKE and steer with the arrows. Drag the view to orbit. Pinch to zoom. Hold BRAKE after stopping to reverse. Every city street reaches the outer ring. Take the north exit for your last highway, east for Western Ghats, south for Grand Tour or west for Konkan Coast.</p><p>Standard gamepad · triggers for pedals, left stick to steer, A to start or cycle camera, X for handbrake, B to recover and Start to pause.</p>";
    $("#panel").innerHTML = html;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  return { draw, show };
}
export const views = [
  "Chase",
  "Cockpit",
  "Hood",
  "Bumper",
  "Rear",
  "Passenger",
  "Orbit",
  "Cinematic",
  "Drone",
  "Wheel",
];
