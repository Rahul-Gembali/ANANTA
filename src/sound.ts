// @audio/engine — all voices made locally, no sampled tracks or network requests
import { clamp } from "./drive.ts";
export function sound() {
  let c: AudioContext,
    master: GainNode,
    engine: GainNode,
    filter: BiquadFilterNode,
    wind: GainNode,
    horn: GainNode,
    tyre: GainNode,
    squeal: BiquadFilterNode,
    voices: OscillatorNode[] = [],
    noise: AudioBuffer,
    last = 0;
  function gain(out: AudioNode) {
    const g = c.createGain();
    g.gain.value = 0;
    g.connect(out);
    return g;
  }
  function osc(f, type, g) {
    const v = c.createOscillator();
    v.type = type;
    v.frequency.value = f;
    v.connect(g);
    v.start();
    return v;
  }
  function start() {
    if (c) {
      c.resume();
      return;
    }
    try {
      c = new AudioContext();
    } catch {
      return;
    }
    master = gain(c.destination);
    engine = gain(master);
    filter = c.createBiquadFilter();
    filter.frequency.value = 300;
    filter.connect(engine);
    voices = [
      osc(55, "sawtooth", filter),
      osc(110, "triangle", filter),
      osc(82, "sine", filter),
    ];
    horn = gain(master);
    osc(371, "square", horn);
    osc(448, "triangle", horn);
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    let b = noise.getChannelData(0);
    for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    const white = c.createBufferSource();
    white.buffer = noise;
    white.loop = true;
    white.start();
    function filtered(f, q, n = c.createBiquadFilter()) {
      n.type = "bandpass";
      n.frequency.value = f;
      n.Q.value = q;
      white.connect(n);
      let g = gain(master);
      n.connect(g);
      return g;
    }
    wind = filtered(920, 0.6);
    squeal = c.createBiquadFilter();
    tyre = filtered(1770, 9, squeal);
  }
  function play(p, o, gas, inside, honk, active) {
    if (!c) return;
    const t = c.currentTime;
    const set = (v: AudioParam, n, dt = 0.06) => v.setTargetAtTime(n, t, dt);
    set(master.gain, active && !o.mute ? o.volume * 0.01 : 0);
    const r = p.rpm / 60;
    voices.forEach((v, i) => set(v.frequency, r * [2, 4.016, 3][i], 0.04));
    set(filter.frequency, (inside ? 165 : 360) + r * (gas ? 8 : 4));
    set(
      engine.gain,
      ((0.065 + 0.044 * gas + 0.00037 * r) * o.volumeMotor) / 75,
    );
    set(horn.gain, honk ? 0.098 : 0, 0.015);
    set(
      wind.gain,
      (o.volumeWorld / 75) *
        (clamp(Math.abs(p.v) / 98) * 0.14 +
          (["Rain", "Storm"].includes(o.weather)
            ? (0.13 * o.weatherIntensity) / 80
            : 0)),
    );
    const rain = o.weather === "Rain" || o.weather === "Storm";
    set(
      squeal.frequency,
      1770 +
        p.drift *
          (Math.min(550, Math.abs(p.side) * 80) - 720 + Math.sin(t * 17) * 40),
    );
    set(
      tyre.gain,
      (p.slip *
        p.slip *
        (0.37 + 0.18 * p.drift) *
        (rain ? 0.58 : 1) *
        o.volumeTyre) /
        75,
    );
    if (p.impact > 0.12 && t - last > 0.48) {
      last = t;
      let src = c.createBufferSource();
      src.buffer = noise;
      src.playbackRate.value = 0.094;
      let g = gain(master);
      g.gain.value = 0.6 * p.impact;
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.53);
      src.connect(g);
      src.start();
      src.stop(t + 0.6);
    }
  }
  return { start, play };
}
