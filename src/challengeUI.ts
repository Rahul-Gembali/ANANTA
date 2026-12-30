import {
  Challenge,
  course,
  displayScore,
  improvement,
  kinds,
  medal,
  medals,
  record,
  recordKey,
  stopDepth,
  stopHalf,
  type Course,
} from "./challenges.ts";
import { clamp, routes, type Driver, type Road } from "./drive.ts";
import { clock } from "./trip.ts";
import { icon } from "./icons";

function goal(c: Course, score: number | null) {
  const rank = score === null ? 0 : medal(c, score);
  return (
    '<div class="targets">' +
    c.targets
      .map(
        (v, i) =>
          '<div class="tier tier' +
          (i + 1) +
          (rank >= i + 1 ? " earned" : "") +
          '"><small>' +
          medals[i + 1] +
          "</small>" +
          displayScore(c, v) +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
export function menu(seed: number) {
  const list = kinds.map((id) => {
    const c = course(id, seed),
      pb = record(c);
    return { c, pb, rank: pb === null ? 0 : medal(c, pb) };
  });
  // The four permanent events keep the same targets when the daily rotates.
  const tour = list.filter(({ c }) => !c.day);
  const count = tour.reduce((sum, { rank }) => sum + rank, 0);
  const total = tour.reduce((sum, { c }) => sum + c.targets.length, 0);
  const medalsBar =
    '<div class="medalBar">' +
    icon("cupWin") +
    "<b>" +
    (count === total ? "All medals earned" : "Tour medals") +
    " · " +
    count +
    " / " +
    total +
    "</b><span>" +
    tour
      .map(
        ({ rank, c }) =>
          '<span title="' +
          c.name +
          '">' +
          c.targets
            .map((_, i) => '<i class="tier' + (rank > i ? i + 1 : 0) + '"></i>')
            .join("") +
          "</span>",
      )
      .join("") +
    "</span></div>";

  const glyphs = ["flag", "weave", "drift", "cup", "calendar"];
  return (
    medalsBar +
    '<div class="events">' +
    list
      .map(({ c, pb, rank }, i) => {
        return (
          '<button class="eventTile ' +
          c.id +
          '" data-act="brief-' +
          c.id +
          '">' +
          (i ? "" : '<img id="rallyArt" alt="">') +
          '<span class="eventIcon">' +
          icon(glyphs[i]) +
          '</span><span class="eventCopy"><strong>' +
          c.name +
          "</strong><small>" +
          c.tag +
          "</small>" +
          (pb !== null
            ? '<small class="tier' +
              rank +
              '">' +
              (rank ? medals[rank] : "Best") +
              " · " +
              displayScore(c, pb) +
              "</small>"
            : "") +
          "</span>" +
          icon("right") +
          "</button>"
        );
      })
      .join("") +
    "</div>"
  );
}
export function brief(c: Course, car: string, active: boolean) {
  const pb = record(c);
  return (
    '<div class="raceInfo"><div class="raceIntro">' +
    c.tag +
    " · " +
    car +
    '</div><strong class="raceGoal">' +
    c.objective +
    "</strong><p>" +
    c.rules +
    "</p>" +
    (c.id === "rally"
      ? '<div class="stageLine">Ananta City ' +
        icon("right") +
        " Konkan Coast " +
        icon("right") +
        " Snow Pass</div>"
      : "") +
    '<div class="raceTips">Drive with WASD or touch. Use Space or E-BRK to slide. The clock starts when you move.</div>' +
    (active ? "<p>Starting replaces your current run.</p>" : "") +
    "</div>" +
    goal(c, pb) +
    '<p class="eventPB">' +
    (pb === null
      ? "Set your first personal best"
      : "Personal best · " + displayScore(c, pb)) +
    "</p>" +
    '<button class="primary" data-act="launchEvent">Start challenge ' +
    icon("arrow") +
    '</button><button data-act="events">All challenges</button>'
  );
}
export function finishEvent(run: Challenge) {
  const c = run.course,
    score = run.score,
    prior = record(c);
  const better = improvement(c, score, prior);
  let saved = true;
  if (better)
    try {
      localStorage.setItem(recordKey(c), String(score));
    } catch {
      saved = false;
    }
  const rank = medal(c, score);
  const headline = !saved
    ? "Local storage unavailable"
    : better && prior !== null
      ? "New personal best"
      : better
        ? "First finish"
        : "Best · " + displayScore(c, prior);
  const line = (label: string, value: string) =>
    '<div class="keys">' + label + "<b>" + value + "</b></div>";
  let details = "";
  if (c.id === "rally")
    details = run.splits
      .map((v, i) =>
        line(routes[c.stages[i].route], clock(v - (run.splits[i - 1] || 0))),
      )
      .join("");
  if (c.id === "drift")
    details =
      line("Highest multiplier", run.longest + "×") +
      line("Impacts and recoveries", String(run.faults));
  else
    details += line(
      c.id === "tea"
        ? "Chai delivered"
        : c.id === "rally"
          ? "Gold lanes"
          : "Gates cleared",
      run.hits + " / " + c.stages.reduce((n, s) => n + s.gates.length, 0),
    );
  details += c.timed
    ? line(
        "Drive time · penalties",
        clock(run.elapsed) + " · +" + run.penalty + " s",
      )
    : c.id === "weave"
      ? line(
          "Best streak · speed bonus",
          run.longest + " · +" + run.bonus + " pts",
        )
      : "";
  return (
    '<div class="raceResult tier' +
    rank +
    '">' +
    icon(rank ? "cupWin" : "flag") +
    "<div><small>" +
    (rank ? medals[rank] + " medal" : "Finished") +
    " · " +
    headline +
    "</small><strong>" +
    displayScore(c, score) +
    "</strong></div></div>" +
    goal(c, score) +
    '<p class="eventPB">' +
    (rank === 3
      ? "Gold earned. Can you beat your best?"
      : medals[rank + 1] + " target · " + displayScore(c, c.targets[rank])) +
    "</p>" +
    '<button data-act="retryEvent" class="primary">Try again ' +
    icon("reset") +
    '</button><button data-act="events">All challenges</button>' +
    details +
    '<button data-act="close">Keep driving</button>'
  );
}
export function eventHUD() {
  const hud = document.querySelector<HTMLElement>("#eventHud");
  const [name, score, next, help, bar] = Array.from(
    hud.querySelectorAll<HTMLElement>("small,b,strong,span,i"),
  );
  const set = (el: HTMLElement, v: string) => {
    if (el.textContent !== v) el.textContent = v;
  };
  let last = -1;
  return (run: Challenge | null, p: Driver, road: Road) => {
    const visible = !!run && !run.finished;
    if (hud.hidden === visible) {
      hud.hidden = !visible;
      document.body.classList.toggle("competing", visible);
    }
    if (!visible) return;
    const g = run.gate,
      id = run.id;
    let value = 0,
      action = "",
      hint = "";
    let title = run.course.name;
    if (id === "rally")
      title = routes[road.id] + " · " + (run.stageIndex + 1) + "/3";
    set(name, title);
    set(score, run.course.timed ? clock(run.score) : run.points + " pts");
    if (id === "drift") {
      value = run.chainTime ? run.chainTime / 2 : 1 - run.elapsed / 60;
      action =
        Math.ceil(60 - run.elapsed) +
        "s · " +
        (run.combo
          ? run.combo + "×   +" + Math.round(run.chain)
          : "Drift for points");
      hint = run.combo
        ? "Link or straighten to bank"
        : Math.cos(p.yaw - road.yaw(p.s)) < 0
          ? "Recover to face forward"
          : p.s < run.frontier - 2
            ? "Drive forward " + Math.ceil(run.frontier - p.s) + " m"
            : "30 km/h · Turn + E-BRK";
    } else {
      const dx = p.x - road.x(p.s),
        d = g.s - p.s;
      const prior = run.stage.gates[run.index - 1]?.s || 0;
      value = clamp(1 - d / (g.s - prior));
      if (id === "tea") {
        const zone = Math.abs(d) <= stopDepth;
        action = g.name + " · " + Math.round(Math.abs(d)) + " m";
        const v = Math.hypot(p.v, p.side);
        if (zone) value = run.hold / 0.5;
        hint = zone
          ? Math.abs(dx) > stopHalf
            ? "Move to road centre"
            : v < 0.85
              ? "Hold still…"
              : "Stop and release brake"
          : d < 0
            ? "Hold brake to reverse"
            : v > 2 && d < (v * v) / 16 + v * 0.42
              ? "Brake now"
              : "Delivery " + (run.index + 1) + " of 3";
      } else {
        action =
          (g.lane < 0
            ? "← Left lane"
            : g.lane > 0
              ? "Right lane →"
              : "Centre") +
          " · " +
          Math.max(0, Math.round(d)) +
          " m";
        hint =
          "Gate " +
          (run.index + 1) +
          "/" +
          run.stage.gates.length +
          " · " +
          (id === "weave"
            ? run.streak + " streak"
            : id === "rally"
              ? run.hits + " gold"
              : "+" + run.penalty + " s");
        if (run.offRoute || d < 0) {
          action = "Return to route";
          hint = "Tap recover or press R";
        } else if (Math.cos(p.yaw - road.yaw(p.s)) < 0)
          hint = "Turn around or recover";
      }
    }
    if (!run.started) hint = "Accelerate to start";
    const flash = run.cueUntil > run.elapsed;
    set(next, action);
    set(help, flash ? run.cue : hint);
    const tone = flash ? (run.bad ? "miss" : "good") : "";
    if (help.className !== tone) help.className = tone;
    const width = Math.round(clamp(value) * 100);
    if (last !== width) {
      last = width;
      bar.style.transform = "scaleX(" + width / 100 + ")";
    }
  };
}
