// Optional private WebRTC data channel. No lobby, signalling server, media or
// relay. The two players exchange one offer and one answer out of band.
import { cars, routes, type Driver, type Road } from "./drive.ts";
export type Pose = {
  route: number;
  seed: number;
  car: number;
  color: string;
  x: number;
  s: number;
  yaw: number;
  v: number;
  grade: number;
  bank: number;
  brake: boolean;
  lights: boolean;
};
export function decodePose(raw: unknown): Pose | null {
  if (typeof raw !== "string" || raw.length > 440) return null;
  try {
    const a = JSON.parse(raw);
    if (
      !a ||
      ![a.route, a.seed, a.car].every(Number.isInteger) ||
      !routes[a.route] ||
      !cars[a.car] ||
      a.seed < 1 ||
      a.seed > 999 ||
      ![a.x, a.s, a.yaw, a.v, a.grade, a.bank].every(Number.isFinite) ||
      Math.abs(a.s) > 1e8 ||
      Math.abs(a.x) > 700 ||
      Math.abs(a.v) > 125 ||
      Math.abs(a.grade) > 1 ||
      Math.abs(a.bank) > 1 ||
      Math.abs(a.yaw) > 1e6 ||
      typeof a.color !== "string" ||
      !/^#[0-9a-f]{6}$/i.test(a.color) ||
      typeof a.brake !== "boolean" ||
      typeof a.lights !== "boolean"
    )
      return null;
    return a;
  } catch {
    return null;
  }
}
export function link(changed: () => void) {
  let pc: RTCPeerConnection = null,
    channel: RTCDataChannel = null;
  let received: Pose = null,
    when = 0,
    last = -1000,
    code = "",
    status = "Ready to pair",
    host = false;
  let local: BroadcastChannel = null,
    paired = false;
  function nearby(key: string, hosting: boolean) {
    close();
    host = hosting;
    local = new BroadcastChannel("ananta-standalone-" + key);
    local.onmessage = (e) => {
      if (e.data === "leave") {
        close();
        report("Drive ended");
        return;
      }
      if (e.data === "join" && host) {
        local.postMessage("welcome");
        paired = true;
        code = "";
        report("Connected · resume your drive");
        return;
      }
      if (e.data === "welcome" && !host) {
        paired = true;
        report("Connected · resume your drive");
        return;
      }
      const q = decodePose(e.data);
      if (paired && q) {
        received = q;
        when = performance.now();
      }
    };
    if (host) {
      code = "TAB-" + key;
      report(
        "Local only · paste this invite in another window of this browser.",
      );
    } else {
      local.postMessage("join");
      report("Waiting for a window in this browser…");
    }
  }
  function report(s: string) {
    status = s;
    changed();
  }
  function close() {
    if (local) {
      if (paired) local.postMessage("leave");
      local.close();
      local = null;
      paired = false;
    }
    const old = pc;
    pc = null;
    channel = null;
    old?.close();
    received = null;
    code = "";
    host = false;
    report("Ready to pair");
  }
  function bind(peer: RTCPeerConnection, data: RTCDataChannel) {
    if (peer !== pc || channel || data.label !== "ananta") {
      data.close();
      return;
    }
    channel = data;
    data.onopen = () => {
      if (peer === pc) {
        code = "";
        report("Connected · resume your drive");
      }
    };
    data.onmessage = (e) => {
      if (peer !== pc) return;
      const q = decodePose(e.data);
      if (q) {
        received = q;
        when = performance.now();
      }
    };
    data.onclose = () => {
      if (peer === pc) {
        close();
        report("Drive ended");
      }
    };
  }
  async function pair(
    action: "invite" | "join" | "accept" | "local",
    input = "",
  ) {
    let peer: RTCPeerConnection;
    try {
      if (action === "local") return nearby(crypto.randomUUID(), true);
      if (action === "join" && /^TAB-[a-f0-9-]{36}$/.test(input.trim()))
        return nearby(input.trim().slice(4), false);
      const remote = action !== "invite";
      if (remote && (input.length > 16000 || !input.trim().startsWith("AN1-")))
        throw Error();
      const sdp = remote ? atob(input.trim().slice(4)) : "";
      if (
        remote &&
        (!sdp.startsWith("v=0") ||
          !sdp.includes("m=application") ||
          /m=(video|audio)/.test(sdp))
      )
        throw Error();
      if (action === "accept") {
        peer = pc;
        if (!host || !peer || peer.signalingState !== "have-local-offer")
          throw Error();
        await peer.setRemoteDescription({ type: "answer", sdp });
        if (pc === peer && !connected()) report("Connecting…");
        return;
      }
      close();
      host = action === "invite";
      report("Preparing link…");
      peer = pc = new RTCPeerConnection({ iceServers: [] });
      peer.onconnectionstatechange = () => {
        if (pc !== peer) return;
        if (peer.connectionState === "failed") {
          close();
          report("Connection failed. Try the same Wi-Fi.");
        } else if (peer.connectionState === "disconnected")
          report("Reconnecting…");
        else if (peer.connectionState === "connected" && connected())
          report("Connected · resume your drive");
      };
      if (host)
        bind(
          peer,
          peer.createDataChannel("ananta", {
            ordered: false,
            maxRetransmits: 0,
          }),
        );
      else {
        peer.ondatachannel = (e) => bind(peer, e.channel);
        await peer.setRemoteDescription({ type: "offer", sdp });
      }
      await peer.setLocalDescription();
      if (peer.iceGatheringState !== "complete")
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 3500);
          peer.onicegatheringstatechange = () => {
            if (peer.iceGatheringState === "complete") {
              clearTimeout(timer);
              resolve();
            }
          };
        });
      if (peer !== pc || connected()) return;
      if (!peer.localDescription.sdp.includes("a=candidate:")) {
        if (host && typeof BroadcastChannel !== "undefined")
          return nearby(crypto.randomUUID(), true);
        close();
        report(
          "No local connection available. Check Wi-Fi or use two windows.",
        );
        return;
      }
      code = "AN1-" + btoa(peer.localDescription.sdp);
      report(
        host
          ? "Send your invite, then paste the reply."
          : "Send this reply to the host.",
      );
    } catch {
      if (peer && peer !== pc) return;
      report(
        typeof RTCPeerConnection === "undefined"
          ? "WebRTC is unavailable here."
          : "Check the code and try again.",
      );
    }
  }
  function connected() {
    return paired || channel?.readyState === "open";
  }
  function send(
    p: Driver,
    road: Road,
    car: number,
    color: string,
    lights: boolean,
  ) {
    const now = performance.now();
    if (!connected() || now - last < 48 || channel?.bufferedAmount > 4096)
      return;
    last = now;
    const { x, s, yaw, v, grade, bank } = p;
    const data = JSON.stringify({
      x,
      s,
      yaw,
      v,
      grade,
      bank,
      route: road.id,
      seed: road.seed,
      car,
      color,
      lights,
      brake: p.braking > 0.04,
    });
    if (local) local.postMessage(data);
    else channel.send(data);
  }
  return {
    close,
    pair,
    connected,
    send,
    get status() {
      return status;
    },
    get code() {
      return code;
    },
    get host() {
      return host;
    },
    get pose() {
      return connected() && performance.now() - when < 2600 ? received : null;
    },
  };
}
