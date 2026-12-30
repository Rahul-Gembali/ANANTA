import { link } from "./convoy.ts";
import { $, notify } from "./ui";
import {
  cars,
  clamp,
  initial,
  routes,
  type Road,
  type Driver,
} from "./drive.ts";
import { T, clean } from "./mesh";
import { vehicle } from "./car";
export function together(scene: T.Scene) {
  const network = link(refresh);
  let car: ReturnType<typeof vehicle>,
    last = -1,
    driver: Driver;
  function refresh() {
    const el = $("#pairStatus");
    if (!el) return;
    el.textContent = network.status;
    const out = $("#myCode") as HTMLTextAreaElement;
    out.value = network.code;
    $("#shareCode").hidden = !network.code;
    $("[data-act=local]").hidden = network.host;
    $("#connect").hidden = network.connected();
    $("[data-act=accept]").hidden =
      !network.host || network.code.startsWith("TAB-");
    $("[data-act=join]").hidden = network.host;
    $("[data-act=invite]").hidden = network.host;
  }
  const text =
    () => `<p>Wi-Fi beta · Two players can cruise together on a compatible local network. The host sends an invite, the guest joins and sends back the reply, then the host connects. Two windows on one browser can pair with just a local invite. Choose the same route and seed. Your friend appears as a non-colliding car. Traffic and weather stay local.</p>
 <p>Share codes privately with a trusted friend. They contain network connection details. No account or server is needed.</p>
 <h4 id="pairStatus"></h4>
 <div id="connect">
 <button data-act="invite">Create Wi-Fi invite</button><button data-act="local">Create two-window invite</button>
 <div id="shareCode" hidden><textarea id="myCode" readonly aria-label="Your code"></textarea><button data-act="copyPair">Copy code</button></div>
 <textarea id="theirCode" aria-label="Friend’s code" placeholder="Paste your friend’s code here" maxlength="16000" spellcheck="false"></textarea>
 <button data-act="join">Join and create reply</button>
 <button data-act="accept">Connect with reply</button>
 </div>
 <button data-act="unpair">Disconnect / reset</button><button data-act="close" class="primary">Resume drive</button>`;
  function command(a: string) {
    if (!$("#pairStatus")) return false;
    if (a === "local" || a === "invite" || a === "join" || a === "accept") {
      const input = $("#theirCode") as HTMLTextAreaElement;
      void network.pair(a, input.value);
      input.value = "";
    } else if (a === "copyPair") {
      const out = $("#myCode") as HTMLTextAreaElement;
      out.select();
      navigator.clipboard
        ?.writeText(network.code)
        .then(
          () =>
            $("#pairStatus") && ($("#pairStatus").textContent = "Code copied"),
        )
        .catch(() => out.select());
    } else if (a === "unpair") network.close();
    else return false;
    return true;
  }
  function draw(
    p: Driver,
    road: Road,
    ox: number,
    os: number,
    dt: number,
    active: boolean,
    solo: boolean,
  ) {
    const q = network.pose,
      el = $("#partner");
    if (car) car.root.visible = false;
    if (!network.connected() && car) {
      clean(car.root);
      car = null;
      last = -1;
    }
    if (!active || !network.connected()) {
      if (el.textContent) el.textContent = "";
      return;
    }
    if (!q) {
      el.textContent = "Paired · waiting for driver";
      return;
    }
    if (q.route !== road.id || q.seed !== road.seed) {
      el.textContent = "Friend · " + routes[q.route] + " · Seed " + q.seed;
      return;
    }
    const dist = Math.hypot(p.x - q.x, p.s - q.s);
    el.textContent = solo
      ? "Friend hidden · Solo drive"
      : cars[q.car].name +
        " · " +
        Math.round(dist) +
        " m " +
        ((q.x - p.x) * Math.sin(p.yaw) + (q.s - p.s) * Math.cos(p.yaw) > 0
          ? "ahead"
          : "behind");
    if (solo || dist > 285 || dist < 2.6) return;
    if (q.car !== last) {
      if (car) clean(car.root);
      car = vehicle(q.car, 0);
      scene.add(car.root);
      last = q.car;
      driver = initial(road, q.s);
      driver.x = q.x;
      driver.yaw = q.yaw;
    }
    const weight =
      Math.abs(q.s - driver.s) + Math.abs(q.x - driver.x) > 14
        ? 1
        : 1 - Math.exp(-dt * 21);
    driver.x += (q.x - driver.x) * weight;
    driver.s += (q.s - driver.s) * weight;
    driver.yaw +=
      Math.atan2(Math.sin(q.yaw - driver.yaw), Math.cos(q.yaw - driver.yaw)) *
      weight;
    driver.v = q.v;
    for (const a of driver.corners) a.spin += (q.v * dt) / 0.353;
    car.root.visible = true;
    car.root.position.set(driver.x - ox, road.y(driver.s), os - driver.s);
    car.root.rotation.set(q.grade, -driver.yaw, q.bank, "YXZ");
    car.paint.color.set(q.color);
    car.update(driver, q.brake, q.lights, 0, false, true, false);
  }
  return { draw, network, text, command, refresh };
}
