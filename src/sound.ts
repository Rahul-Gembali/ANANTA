import { neighbours, acousticZone } from "./acoustics.ts";
import { biome, Road } from "./drive.ts";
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
  let air: Band,
    road: Band,
    rain: Band,
    tyre: Band,
    grind: Band,
    spray: Band,
    turbo: Band,
    ambient: Band;
  let crashBus: GainNode,
    send: GainNode,
    output: GainNode,
    turbine: GainNode,
    spool: OscillatorNode;
  const voices = [];
  let lastSeam = 0,
    nextCrackle = 0,
    lastBlink = -1;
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
    output = gain(limiter);
    master = gain(output, 1);
    // Two staggered reflections with a low-pass dissipative feedback path.
    send = gain(output);
    for (const [ms, side] of [
      [0.053, -0.71],
      [0.083, 0.71],
    ]) {
      const delay = c.createDelay(0.2),
        tone = c.createBiquadFilter();
      delay.delayTime.value = ms;
      tone.frequency.value = 2300;
      master.connect(delay);
      delay.connect(tone);
      tone.connect(pan(send, side));
      tone.connect(gain(delay, 0.39));
    }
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
    for (let i = 0; i < 3; i++) {
      const position = pan(master),
        hum = gain(position);
      voices.push({
        position,
        hum,
        engine: osc(65, "triangle", hum),
        wash: band(position, 480, 0.87),
        q: null,
      });
    }
    spray = band(master, 4800, 0.66);
    turbo = band(master, 2600, 1.75);
    turbine = gain(master);
    spool = osc(900, "sine", turbine);
    ambient = band(pan(master, -0.44), 225, 0.72);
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
    route = new Road(o.route, o.seed),
    signal = 0,
  ) {
    if (!c) return;
    const t = c.currentTime;
    const set = (param: AudioParam, value: number, tau = 0.045) =>
      param.setTargetAtTime(value, t, tau);
    const enabled = active && !o.mute && o.volume > 0;
    set(output.gain, enabled ? o.volume * 0.01 : 0, 0.012);
    if (!enabled) {
      lastDriver = undefined;
      lastHit = p.hit;
      return;
    }
    const tunnel = acousticZone(p, route);
    set(send.gain, 0.295 * tunnel + 0.041 * Number(route.city), 0.07);
    set(crashBus.gain, o.collisions ? o.volumeCrash / 75 : 0, 0.012);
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
    const surface = biome(p.s, route.id, route.seed);
    const asphalt = [152, 189, 135, 201, 125, 93][surface];
    set(road.f, asphalt + speed * (surface === 5 ? 2.8 : 4.9) + tunnel * 95);
    const wetness = Math.max(
      o.wetness / 100,
      wet ? o.weatherIntensity / 100 : 0,
    );
    set(spray.g, world * cabin * wetness * 0.164 * clamp(speed / 25));
    set(spray.f, 2350 + speed * 28);
    set(ambient.f, [382, 230, 3200, 263, 459, 799][surface]);
    set(
      ambient.g,
      world *
        cabin *
        (1 - tunnel) *
        (0.022 + 0.012 * Math.sin(t * 1.36)) *
        (1 - clamp(speed / 38)),
    );
    const turboLoad =
      o.car === 1 || o.car === 2 ? load * clamp((p.rpm - 1800) / 3100) : 0;
    set(turbo.g, turboLoad * 0.082 * motor * cabin, 0.16);
    set(turbo.f, 1700 + turboLoad * 2700, 0.19);
    set(turbine.gain, turboLoad * 0.013 * motor * cabin, 0.21);
    set(spool.frequency, 665 + turboLoad * 1680, 0.19);
    const seam = Math.floor((route.city ? p.dist : p.s) / 34);
    if (lastDriver === p && seam !== lastSeam && speed > 5 && world) {
      const g = world * cabin * 0.053 * clamp(speed / 24);
      burst(master, 193, 57, g, 0.075, 0, true);
      burst(master, 175, 51, 0.74 * g, 0.078, 2.6 / speed, true);
    }
    lastSeam = seam;
    const blink = Math.floor(t * 2.23);
    if (signal && blink !== lastBlink && world)
      burst(master, blink % 2 ? 890 : 1280, 312, 0.037 * world, 0.045, 0, true);
    lastBlink = blink;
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
    neighbours(p, fleet, voices);
    for (const a of voices) {
      const level = (a.level * cabin * o.volumeTraffic) / 75;
      if (!level) {
        set(a.hum.gain, 0);
        set(a.wash.g, 0);
        continue;
      }
      const q = a.q,
        heavy = q.id === 7 || q.id === 8,
        bike = q.id === 9;
      set(a.position.pan, a.pan, 0.031);
      set(
        a.engine.frequency,
        a.pitch *
          ((heavy ? 38 : bike ? 112 : 56) + Math.abs(q.v) * (bike ? 6.2 : 2.8)),
        0.035,
      );
      set(a.hum.gain, level * (heavy ? 0.153 : bike ? 0.113 : 0.074));
      set(
        a.wash.g,
        level * (0.038 + 0.295 * clamp(a.speed / 32) + wetness * 0.047),
      );
      set(a.wash.f, a.pitch * (heavy ? 366 : bike ? 1080 : 625));
    }
    if (lastDriver === p && !ev && motor) {
      if (lastGear !== p.gear && lastGear > 0 && p.gear > 0 && speed > 7) {
        burst(master, 157, 53, 0.079 * motor, 0.132, 0, true);
        burst(master, 920, 270, 0.097 * motor, 0.13);
      }
      if (priorLoad > 0.57 && !gas && p.rpm > 4300 && t - lastLift > 0.8) {
        burst(master, 260, 90, 0.15 * motor, 0.22);
        if (o.car === 1 || o.car === 2)
          burst(master, 4300, 950, 0.16 * motor, 0.325, 0.044);
        if ((o.car === 0 || o.car === 3) && t > nextCrackle) {
          burst(master, 167, 49, 0.18 * motor, 0.101, 0.124, true);
          burst(master, 1920, 320, 0.165 * motor, 0.09, 0.12);
          burst(master, 890, 160, 0.095 * motor, 0.063, 0.208);
          nextCrackle = t + 2.2;
        }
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
  function cue(bad: boolean, finish: boolean, options) {
    if (!c || !output || options.mute || !options.volume) return;
    const vol = options.volume * 0.00086;
    burst(
      c.destination,
      bad ? 280 : 560,
      bad ? 90 : finish ? 1390 : 930,
      vol,
      finish ? 0.38 : 0.17,
      0,
      true,
    );
  }
  return { start, play, cue };
}
