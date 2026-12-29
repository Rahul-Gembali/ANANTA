// @audio/engine — combustion pulses, electric drive and road sounds are synthesized locally.
import { clamp, type Driver, type defaults } from "./drive.ts";
const motors = [
  { order: 4, bass: 0.082, air: 0.18, cut: 980 }, // cross-plane V8
  { order: 3, bass: 0.054, air: 0.26, cut: 1430 }, // six
  { order: 2, bass: 0.09, air: 0.135, cut: 760 }, // four
  { order: 5, bass: 0.048, air: 0.29, cut: 1820 }, // V10
  { order: 1, bass: 0.02, air: 0.06, cut: 2980 }, // direct electric drive
];
export function sound() {
  let c: AudioContext, master: GainNode, noise: AudioBuffer;
  let engine: GainNode,
    intake: GainNode,
    rumble: GainNode,
    exhaust: BiquadFilterNode,
    horn: GainNode;
  let firing: OscillatorNode, sub: OscillatorNode, gear: OscillatorNode;
  let air: Band, road: Band, rain: Band, tyre: Band, passing: Band, grind: Band;
  let passPan: StereoPannerNode, crashBus: GainNode;
  let lastHit: Driver["hit"] = null,
    lastDriver: Driver,
    lastGear = 0,
    lastCar = -1,
    priorLoad = 0;
  let lastLift = -1;
  function gain(out: AudioNode, level = 0) {
    const g = c.createGain();
    g.gain.value = level;
    g.connect(out);
    return g;
  }
  function pan(out: AudioNode, position = 0) {
    const g = c.createStereoPanner();
    g.pan.value = position;
    g.connect(out);
    return g;
  }
  function osc(f: number, type: OscillatorType, out: AudioNode) {
    const v = c.createOscillator();
    v.type = type;
    v.frequency.value = f;
    v.connect(out);
    v.start();
    return v;
  }
  function band(out: AudioNode, hz: number, q: number) {
    const g = gain(out),
      filter = c.createBiquadFilter(),
      source = c.createBufferSource();
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.value = hz;
    source.buffer = noise;
    source.loop = true;
    source.connect(filter);
    filter.connect(g);
    source.start(0, Math.random());
    return { g: g.gain, f: filter.frequency };
  }
  type Band = ReturnType<typeof band>;
  function start() {
    if (c) {
      if (c.state === "suspended") void c.resume();
      return;
    }
    try {
      c = new AudioContext();
    } catch {
      return;
    }
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 7;
    limiter.ratio.value = 9;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.18;
    limiter.connect(c.destination);
    master = gain(limiter);
    crashBus = gain(master);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    exhaust = c.createBiquadFilter();
    exhaust.frequency.value = 350;
    exhaust.connect(master);
    engine = gain(exhaust);
    rumble = gain(exhaust);
    intake = gain(exhaust);
    firing = osc(45, "sine", engine);
    sub = osc(25, "triangle", rumble);
    gear = osc(120, "sine", intake);
    horn = gain(master);
    osc(370, "triangle", horn);
    osc(447, "triangle", horn);
    air = band(master, 780, 0.72);
    road = band(master, 220, 0.6);
    rain = band(master, 3800, 0.53);
    tyre = band(master, 1600, 7);
    grind = band(crashBus, 1400, 1.45);
    passPan = pan(master);
    passing = band(passPan, 430, 0.95);
  }
  function burst(
    out: AudioNode,
    hz: number,
    end: number,
    volume: number,
    duration: number,
    delay = 0,
    tonal = false,
  ) {
    const at = c.currentTime + delay;
    const env = gain(out);
    env.gain.setValueAtTime(0.00001, at);
    env.gain.linearRampToValueAtTime(Math.max(0.0001, volume), at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.00001, at + duration);
    const src = tonal ? c.createOscillator() : c.createBufferSource();
    let freq: AudioParam;
    if ("buffer" in src) {
      src.buffer = noise;
      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.8;
      freq = filter.frequency;
      src.connect(filter);
      filter.connect(env);
    } else {
      freq = src.frequency;
      src.connect(env);
    }
    freq.setValueAtTime(hz, at);
    freq.exponentialRampToValueAtTime(end, at + duration);
    src.start(at);
    src.stop(at + duration + 0.01);
    src.onended = () => {
      src.disconnect();
      env.disconnect();
    };
  }
  function play(
    p: Driver,
    o: typeof defaults,
    gas,
    inside: boolean,
    honk: boolean,
    active: boolean,
    fleet = [],
  ) {
    if (!c) return;
    const t = c.currentTime;
    const set = (param: AudioParam, value: number, tau = 0.045) =>
      param.setTargetAtTime(value, t, tau);
    set(master.gain, active && !o.mute ? o.volume * 0.01 : 0, 0.018);
    set(crashBus.gain, o.collisions ? o.volumeCrash / 75 : 0, 0.012);
    if (!active) {
      lastHit = p.hit;
      lastGear = p.gear;
      return;
    }
    const spec = motors[o.car],
      ev = o.car === 4;
    const speed = Math.hypot(p.v, p.side),
      wet = ["Rain", "Storm"].includes(o.weather);
    const motor = o.volumeMotor / 75,
      world = o.volumeWorld / 75,
      cabin = inside ? 0.58 : 1;
    const load = p.load * (p.shift ? 0.38 : 1);
    if (lastCar !== o.car) {
      if (ev) firing.type = "sine";
      else {
        // A short asymmetric exhaust impulse repeated at cylinder firing rate.
        const real = new Float32Array(19),
          imag = new Float32Array(19);
        for (let i = 1; i < imag.length; i++)
          imag[i] =
            ((i % spec.order === 0 ? 0.52 : 1) * Math.exp(-i * spec.air)) /
            Math.sqrt(i);
        firing.setPeriodicWave(c.createPeriodicWave(real, imag));
      }
      lastCar = o.car;
    }
    const hz = ev
      ? 65 + speed * 7.6
      : (p.rpm / 60) * spec.order * (1 + 0.006 * Math.sin(37 * t) * (1 - load));
    const engaged = ev ? clamp(speed / 4 + gas * 0.25) : 1;
    set(firing.frequency, hz, 0.028);
    set(sub.frequency, hz * (ev ? 0.5 : 2 / spec.order), 0.044);
    set(gear.frequency, ev ? hz * 3.17 : hz * 2.007, 0.035);
    set(
      exhaust.frequency,
      (ev ? 760 : 230) * cabin +
        spec.cut * (0.23 + load * 0.78 + p.rpm / 13000) * cabin,
    );
    set(
      engine.gain,
      motor * engaged * (ev ? 0.036 + 0.046 * load : 0.11 + 0.149 * load),
    );
    set(rumble.gain, motor * engaged * spec.bass * (0.64 + load));
    set(
      intake.gain,
      motor * engaged * spec.air * (ev ? 0.35 : 0.19) * (0.38 + load),
    );
    set(horn.gain, honk ? 0.15 : 0, 0.014);
    set(air.g, world * cabin * 0.21 * clamp(speed / 80) ** 1.5);
    set(
      road.g,
      world * (0.16 + o.wetness * 0.00065) * clamp(speed / 31) * cabin,
    );
    set(road.f, 145 + speed * 5);
    set(
      rain.g,
      wet
        ? world *
            (o.weatherIntensity / 100) *
            (0.066 + 0.055 * clamp(speed / 28)) *
            (inside ? 0.8 : 1)
        : 0,
    );
    set(rain.f, inside ? 2200 : 4600);
    const slip = clamp(p.slip + p.brakeLock * 0.3);
    set(
      tyre.f,
      1130 + 470 * slip + Math.min(340, speed * 6) + Math.sin(t * 21) * 54,
    );
    set(
      tyre.g,
      (slip *
        slip *
        (0.39 + 0.16 * p.drift) *
        (wet ? 0.54 : 1) *
        o.volumeTyre) /
        75,
    );
    set(grind.g, p.scrape * 0.42 * cabin);
    set(grind.f, 500 + speed * 39 + 160 * Math.sin(t * 81));
    // Closest moving neighbour, with lateral panning and a pitch fall on pass.
    let nearest = 26,
      lateral = 0,
      approach = 0,
      relative = 0;
    const sn = Math.sin(p.yaw),
      cs = Math.cos(p.yaw);
    for (const q of fleet) {
      const x = q.x - p.x,
        s = q.s - p.s,
        d = Math.hypot(x, s);
      if (d >= nearest) continue;
      const vx = p.v * sn + p.side * cs - q.v * Math.sin(q.yaw),
        vs = p.v * cs - p.side * sn - q.v * Math.cos(q.yaw);
      nearest = d;
      lateral = x * cs - s * sn;
      approach = (vx * x + vs * s) / Math.max(1, d);
      relative = Math.hypot(vx, vs);
    }
    set(passPan.pan, clamp(lateral / 6, -1, 1));
    set(
      passing.g,
      world * cabin * 0.27 * (1 - nearest / 26) ** 2 * clamp(relative / 28),
    );
    set(passing.f, 520 * (1 + clamp(approach / 260, -0.3, 0.3)));
    if (lastDriver === p && !ev && motor) {
      if (lastGear !== p.gear && lastGear > 0 && p.gear > 0 && speed > 7) {
        burst(master, 157, 53, 0.079 * motor, 0.132, 0, true);
        burst(master, 920, 270, 0.097 * motor, 0.13);
      }
      if (priorLoad > 0.57 && !gas && p.rpm > 4300 && t - lastLift > 0.8) {
        burst(master, 260, 90, 0.15 * motor, 0.22);
        lastLift = t;
      }
    }
    lastDriver = p;
    lastGear = p.gear;
    priorLoad = p.load;
    // Consume each contact once, irrespective of frame rate or the shake envelope.
    if (o.collisions && p.hit && p.hit !== lastHit) {
      const h = p.hit,
        f = clamp(h.force / 21, 0.08, 1),
        out = pan(crashBus, h.x * 0.78);
      const k = f * (inside ? 0.73 : 1);
      burst(out, 118, 33, k * 0.74, 0.19 + 0.28 * f, 0, true);
      burst(out, 1290, 145, k * 1.8, 0.14 + 0.4 * f);
      if (f > 0.29) burst(out, 3670, 410, k * 0.75, 0.41, 0.021);
      if (o.damage && f > 0.62) {
        for (let j = 0; j < 4; j++)
          burst(
            out,
            4510 + j * 730,
            2100,
            k * 0.32,
            0.09 + j * 0.04,
            0.062 + j * 0.037,
          );
      }
      // The outgoing nodes stop automatically. Release the shared pan after decay.
      window.setTimeout(() => out.disconnect(), 940);
    }
    lastHit = p.hit;
  }
  return { start, play };
}
