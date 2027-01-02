import { offlineStatus } from "./offline.ts";
import { menu, brief } from "./challengeUI";
import type { Challenge, Course } from "./challenges.ts";
import { highways, clock, Trip, itinerary, type Leg } from "./trip.ts";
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
export function interfaceFor(
  o: typeof defaults,
  trip: Trip,
  best: () => number,
) {
  $("[data-act=prev]").innerHTML = icon("left");
  $("[data-act=next]").innerHTML = icon("right");
  $("[data-act=drive]").innerHTML = "Free drive" + icon("arrow");
  $("#turn").innerHTML =
    '<div id="tilt-controls" hidden><button data-act="centerTilt" aria-label="Calibrate or enable tilt steering">CENTER TILT</button><span id="tilt-state" role="status">Waiting for sensor</span></div>' +
    '<div id="turn-buttons"><button aria-label="Steer left" data-key="KeyA">' +
    icon("left") +
    '</button><button aria-label="Steer right" data-key="KeyD">' +
    icon("right") +
    '</button></div>' +
    '<div id="wheel-controls" hidden><button id="steering-wheel" type="button" aria-label="Virtual steering wheel: drag clockwise to steer right, counterclockwise to steer left">' +
    '<svg id="wheel-rim" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="48" fill="#101823bb" stroke="#364353" stroke-width="15"/><circle cx="60" cy="60" r="48" fill="none" stroke="#f1f4f7" stroke-opacity=".86" stroke-width="5"/><path d="M20 53 49 56M100 53 71 56M60 71V101" stroke="#9ca9b9" stroke-width="11"/><circle cx="60" cy="60" r="13" fill="#121b26" stroke="#d7dfe8" stroke-width="2.6"/><path d="M55 13H65" stroke="#ff612b" stroke-width="7" /></svg></button></div>';
  let tiltReady = false;
  function syncSteering() {
    document.body.dataset.steering = o.steer;
    $("#turn-buttons").hidden = o.steer === "Wheel" || (o.steer === "Tilt" && tiltReady);
    $("#wheel-controls").hidden = o.steer !== "Wheel";
    $("#tilt-controls").hidden = o.steer !== "Tilt";
  }
  function tiltStatus(ready: boolean, message: string) {
    tiltReady = ready;
    $("#tilt-state").textContent = message;
    syncSteering();
  }
  $("#pedal").innerHTML =
    '<button data-key="Space">E-BRK</button><button data-key="KeyS">BRAKE</button><button data-key="KeyW">GAS</button>';
  function draw(play) {
    const car = cars[o.car];
    $("#garage").hidden = play;
    $("#hud").hidden = !play;
    document.body.classList.toggle("play", play);
    document.body.style.setProperty("--size", String(o.touchSize / 100));
    syncSteering();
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
          (!o.customPaint[o.car] && i === o.paint[o.car]) +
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
      card("events", "flag", "Play", "Challenges");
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
  function show(
    page,
    play,
    api = "",
    run: Challenge | null = null,
    selected: Course | null = null,
    results = "",
  ) {
    const titles = {
      events: "Challenges",
      brief: selected?.name,
      eventResult: run?.course.name,
      route: "Choose route",
      weather: "Conditions",
      keys: "Controls",
      settings: "Settings",
      pause: "Drive paused",
      views: "Cameras",
      pair: "Drive together",
      plan: "Road trip",
      result: "Trip complete",
    };
    const b = (a, t, k = "") =>
      '<button data-act="' + a + '" class="' + k + '">' + t + "</button>";
    let html =
      "<header>" +
      titles[page] +
      button("close", "close", "Close") +
      "</header>";
    if (page === "events") html += menu(o.seed) + b("plan", "Plan a road trip");
    if (page === "brief")
      html += brief(selected, cars[o.car].name, !!run || !!trip.current);
    if (page === "eventResult") html += results;
    if (page === "pause")
      html +=
        b("close", "Resume drive " + icon("arrow"), "primary") +
        (run
          ? b("retryEvent", "Restart " + run.course.name) +
            b("quitEvent", "End challenge and keep driving")
          : "") +
        b("events", "Challenges") +
        b("plan", "Plan a road trip") +
        b("photo", "Photo mode") +
        b("replay", "Instant replay · 12 seconds") +
        b("pair", "Drive together · Wi-Fi") +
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
    if (page === "plan") {
      const options = (items, value, label) =>
        items
          .map(
            (k) =>
              '<option value="' +
              k +
              '" ' +
              (k === value ? "selected" : "") +
              ">" +
              label(k) +
              "</option>",
          )
          .join("");
      html +=
        "<p>Build up to eight highway stages. The timer starts when you move. Every impact or recovery adds three seconds. Stage changes carry your speed up to 94 km/h.</p>";
      html += o.tripPlan
        .map(
          (leg: Leg, i) =>
            '<div class="legs"><select aria-label="Stage ' +
            (i + 1) +
            ' route" data-leg="' +
            i +
            '" data-field="route">' +
            options(highways, leg.route, (k) => routes[k]) +
            '</select><select aria-label="Stage ' +
            (i + 1) +
            ' length" data-leg="' +
            i +
            '" data-field="km">' +
            options([1, 2, 5, 10, 20], leg.km, (k) => k + " km") +
            "</select>" +
            (o.tripPlan.length > 1 ? b("drop" + i, "×") : "") +
            "</div>",
        )
        .join("");
      if (o.tripPlan.length < 8) html += b("addLeg", "+ Add stage");
      html +=
        '<p id="bestTime"></p>' +
        b(
          "beginTrip",
          trip.current
            ? "Restart with this plan"
            : "Start trip " + icon("arrow"),
          "primary",
        );
      if (trip.current) html += b("endTrip", "End trip and keep driving");
    }
    if (page === "result") {
      html +=
        '<div class="timecard">' +
        clock(trip.score) +
        "</div><p>" +
        itinerary(trip.legs) +
        "</p>";
      html += trip.legs
        .map(
          (q, i) =>
            '<div class="keys">' +
            (i + 1) +
            " · " +
            routes[q.route] +
            "<b>" +
            clock(trip.splits[i] - (trip.splits[i - 1] || 0)) +
            "</b></div>",
        )
        .join("");
      html +=
        "<p>Driving " +
        clock(trip.seconds) +
        " · Penalties +" +
        trip.penalty +
        " s" +
        (best() ? " · Best " + clock(best()) : "") +
        "</p>" +
        b("again", "Drive again", "primary") +
        b("plan", "Edit trip") +
        b("close", "Keep cruising");
    }
    if (page === "views") html += views.map((v, i) => b("cam" + i, v)).join("");
    if (page === "route")
      html +=
        (run ? "<p>Switching routes ends your challenge.</p>" : "") +
        b("events", "Challenges") +
        b("plan", "Plan a road trip", "primary") +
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
        '<div class="offline-row"><b>Offline play</b><span id="offline-status" role="status">' + offlineStatus() + "</span></div>" +
        "<h4>Driving</h4>" +
        row("Handling", "physics", ["Arcade", "Semi-realistic"]) +
        row("Brake + turn to drift", "brakeDrift") +
        row("Anti-lock brakes · ABS", "abs") +
        row("Traction control", "tractionControl") +
        row("Steering response", "steerSpeed") +
        row("Automatic steering (optional)", "assist") +
        row("Automatic bend braking", "bendAssist") +
        "<p>Manual steering is the default. The car will not follow the road unless you explicitly enable automatic steering. Automatic bend braking only works with automatic steering. ABS and traction control do not steer the car.</p>" +
        row("Traffic density", "traffic", null, 0, 10) +
        row("Highway overtaking", "passing") +
        row("Traffic speed km/h", "trafficSpeed", null, 30, 120) +
        row("Auto highway exits", "cityExit") +
        row("Crash physics", "collisions") +
        row("Vehicle damage", "damage") +
        "<p>Crash physics off lets you drive through traffic. Road edges still keep you on the route. Turn off vehicle damage to hide dents and prevent new ones. Repair clears existing damage.</p>" +
        row("Automatic lights", "autoLights") +
        row("Touch control size", "touchSize", null, 75, 110) +
        row("Steering control", "steer", ["Buttons", "Wheel", "Tilt"]) +
        "<p>Wheel: drag the steering wheel and release to center it. Tilt: hold the device comfortably, tap Center Tilt to calibrate or enable the sensor, then tilt left or right. Arrow buttons remain available if tilt is unsupported.</p>" +
        "<h4>Bodywork</h4>" +
        '<label>Custom paint<input type="color" id="customPaint" value="' +
        (o.customPaint[o.car] || cars[o.car].colors[o.paint[o.car]]) +
        '"></label>' +
        row("Paint finish", "finish", ["Gloss", "Satin", "Matte", "Metallic"]) +
        b("factory", "Restore factory paint") +
        "<h4>Camera</h4>" +
        row("Field of view", "fov", null, 43, 90) +
        row("Chase distance", "camDist", null, 4, 11, 0.1) +
        row("Live rear-view mirror", "mirror") +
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
        row("Passing traffic", "volumeTraffic") +
        row("Tires", "volumeTyre") +
        row("Impacts and scrapes", "volumeCrash") +
        row("Mute", "mute") +
        "<h4>Drive preset</h4>" +
        b("save", "Save current preset") +
        b("restore", "Load saved preset") +
        b("default", "Reset preferences") +
        `<h4>Asset credits</h4><p>Vayu GT adapts <a href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept" target="_blank" rel="noopener">Car Concept</a> by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Simplified body with replacement materials and wheels. Two sports cars and six traffic models come from Mint. Temple wheels use a cropped <a href="https://commons.wikimedia.org/wiki/File:Konark_Sun_Temple_Wheel.jpg" target="_blank" rel="noopener">Konark photograph</a> by Amartyabag, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a>. Scenery uses Poly Haven assets. <a href="https://github.com/Rahul-Gembali/ANANTA/blob/main/ASSETS.md" target="_blank" rel="noopener">Full credits</a></p>` +
        b("close", "Done", "primary");
    if (page === "keys")
      html +=
        [
          ["Challenges in garage", "C"],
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
          ["Photo / instant replay", "O / Y"],
          ["Instruments", "U"],
          ["Pause / resume", "Esc / P"],
        ]
          .map(
            (v) =>
              '<div class="keys">' + v[0] + "<kbd>" + v[1] + "</kbd></div>",
          )
          .join("") +
        "<p>At 30 km/h or faster, steer and tap BRAKE to drift. Switch to GAS to hold the slide, or steer the other way to straighten. E-BRK gives a sharper slide.</p><p>On touchscreens, hold GAS or BRAKE and steer with arrows, the virtual wheel or calibrated tilt. Choose your steering control in Settings. Drag the view to orbit. Pinch to zoom. Hold BRAKE after stopping to reverse. Every city street reaches the outer ring. Take the north exit for your last highway, east for Western Ghats, south for Grand Tour or west for Konkan Coast.</p><p>Standard gamepad · triggers for pedals, left stick to steer, A to start or cycle camera, X for handbrake, B to recover and Start to pause.</p>";
    $("#panel").innerHTML = html;
    if (page === "events")
      ($("#rallyArt") as HTMLImageElement).src = (
        $("#load img") as HTMLImageElement
      ).src;
    if (["brief", "eventResult"].includes(page))
      $("#panel header").lastElementChild.setAttribute(
        "aria-label",
        page === "brief" ? "Back to challenges" : "Keep driving",
      );
    if (page === "plan")
      $("#bestTime").textContent = best()
        ? "Personal best · " + clock(best())
        : "Set a personal best with this car and itinerary.";
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  return { draw, show, tiltStatus };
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
