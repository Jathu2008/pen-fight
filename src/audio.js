import { POWER_META } from './data/powers.js';
// Offline, mono sound palette. Build each short instrument once, on demand.
// Local noise state keeps playback independent of the match random stream.
export function instrument(key, rate) {
  const data = new Float32Array(Math.ceil(1.2 * rate));
  let end = 0,
    seed = 31337;
  function layer(start, duration, hz, to, peak, attack = 0.004, grain = 0) {
    const offset = Math.floor(start * rate),
      n = Math.floor(duration * rate);
    let phi = 0,
      filter = 0;
    for (let j = 0; j < n; j++) {
      const t = j / rate,
        u = j / n,
        f = hz + (to - hz) * (2 * u - u * u);
      phi += (2 * Math.PI * f) / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      filter += Math.min(0.98, (6.28 * f) / rate) * (seed / 2147483648 - 1 - filter);
      const voice = grain ? filter * grain : Math.sin(phi) + 0.14 * Math.sin(2.007 * phi);
      data[offset + j] += peak * voice * Math.min(1, t / attack) * (1 - u) ** 2;
    }
    end = Math.max(end, offset + n);
  }
  const air = (at, len, hi, lo, amp) => layer(at, len, hi, lo, amp, 0.006, 2);
  const ping = (at, f, len = 0.26, a = 0.13) => {
    layer(at, len, f, f * 0.997, a);
    layer(at, len * 0.45, f * 2.65, f * 2.64, a * 0.23);
  };
  const notes = (freqs, step = 0.06, len = 0.28, a = 0.115) =>
    freqs.forEach((f, i) => ping(step * i, f, len, a));
  const tap = (f, len = 0.1) => {
    air(0, 0.029, 7200, 1800, 0.15);
    layer(0, len, f, f * 0.81, 0.21, 0.001);
    ping(0.002, f * 2.22, len * 0.61, 0.08);
  };
  switch (key) {
    case 'wood':
      tap(530, 0.125);
      layer(0.004, 0.14, 214, 188, 0.1);
      break;
    case 'rubber':
      layer(0, 0.108, 300, 78, 0.32, 0.002);
      air(0, 0.05, 1150, 320, 0.18);
      break;
    case 'metal':
      tap(1420, 0.065);
      notes([2420, 3260], 0.003, 0.24, 0.068);
      break;
    case 'plastic':
      tap(937, 0.065);
      layer(0.012, 0.06, 672, 564, 0.16);
      break;
    case 'flick':
      air(0, 0.146, 850, 5200, 0.13);
      layer(0.01, 0.078, 630, 189, 0.19, 0.001);
      ping(0.014, 1660, 0.054, 0.07);
      break;
    case 'fall':
      air(0, 0.39, 2100, 210, 0.13);
      layer(0, 0.35, 370, 49, 0.15, 0.022);
      layer(0.27, 0.15, 116, 47, 0.2);
      air(0.27, 0.08, 830, 200, 0.14);
      break;
    case 'win':
      layer(0, 0.46, 150, 48, 0.25);
      air(0.07, 0.55, 920, 4800, 0.09);
      for (const f of [196, 294, 392, 494, 587, 784]) layer(0.48, 0.71, f * 0.985, f, 0.072, 0.042);
      notes([392, 494, 587, 784, 988, 1175], 0.093, 0.54);
      ping(0.46, 392, 0.64, 0.1);
      ping(0.48, 784, 0.57, 0.08);
      break;
    case 'freezer':
      notes([1319, 1976, 2637, 2349], 0.047, 0.37, 0.085);
      air(0.01, 0.26, 6750, 4100, 0.045);
      break;
    case 'thunder':
      air(0, 0.38, 5900, 290, 0.22);
      layer(0.02, 0.54, 164, 47, 0.26);
      air(0.102, 0.36, 1580, 180, 0.21);
      break;
    case 'thunderburst':
      layer(0, 0.14, 160, 680, 0.18);
      air(0.081, 0.28, 7900, 520, 0.24);
      layer(0.08, 0.43, 249, 43, 0.31);
      notes([740, 1109], 0.09, 0.22, 0.06);
      break;
    case 'dimension':
      layer(0, 0.68, 1400, 98, 0.16);
      notes([392, 784, 1568], 0.11, 0.35);
      break;
    case 'pandora':
      notes([440, 554, 659, 932, 1318], 0.075, 0.52);
      break;
    case 'berserker':
      air(0, 0.62, 350, 2200, 0.14);
      layer(0.1, 0.55, 126, 36, 0.19);
      break;
    case 'shield':
      tap(424, 0.16);
      notes([659, 988, 1319], 0.026, 0.47, 0.09);
      break;
    case 'timeturner':
      for (let i = 0; i < 4; i++) {
        let t = i * 0.112 - i * i * 0.009;
        air(t, 0.031, 3800, 910, 0.1);
        layer(t, 0.22, 328 + i * 86, 980 + i * 100, 0.124, 0.056);
      }
      ping(0.29, 1047, 0.51);
      break;
    case 'melter':
      air(0, 0.61, 1750, 380, 0.21);
      [0, 0.076, 0.24, 0.32].forEach((t, i) => layer(t, 0.114, 100 + i * 18, 320 - i * 13, 0.19));
      break;
    case 'invisible':
      layer(0, 0.49, 933, 254, 0.14, 0.04);
      air(0, 0.5, 4100, 210, 0.08);
      ping(0, 1397, 0.32, 0.068);
      break;
    case 'return':
      layer(0, 0.22, 247, 740, 0.16, 0.06);
      ping(0.145, 988, 0.36);
      break;
    case 'sleeper':
      notes([784, 587, 493], 0.14, 0.5, 0.115);
      layer(0.14, 0.58, 294, 246, 0.076, 0.082);
      break;
    case 'telesoul':
      for (const f of [430, 437]) layer(0, 0.6, f, f * 1.5, 0.09, 0.09);
      ping(0.26, 1297, 0.33, 0.082);
      break;
    case 'ringstealer':
      notes([1480, 1109, 1661, 2217], 0.055, 0.3, 0.081);
      layer(0.09, 0.24, 389, 780, 0.105);
      break;
    case 'headstealer':
      tap(802, 0.067);
      layer(0.045, 0.14, 360, 1030, 0.13);
      air(0.076, 0.2, 4100, 650, 0.12);
      break;
    case 'collaboration':
      notes([330, 494, 415, 622, 494, 740], 0.058, 0.33, 0.105);
      break;
    case 'switcheroo':
      layer(0, 0.245, 392, 880, 0.15);
      layer(0.085, 0.26, 880, 392, 0.13);
      air(0.02, 0.24, 3300, 750, 0.064);
      break;
    case 'silencer':
      air(0, 0.24, 5100, 220, 0.17);
      [0, 0.112].forEach((t) => layer(t, 0.094, 412, 65, 0.22));
      break;
    case 'polarity':
      layer(0, 0.52, 95, 480, 0.24);
      layer(0.12, 0.61, 620, 83, 0.19);
      break;
    case 'anchor':
      tap(70, 0.28);
      air(0.05, 0.4, 320, 50, 0.23);
      ping(0.16, 210, 0.55);
      break;
    case 'hypnosis':
      notes([523, 554, 659, 554, 523, 494, 523], 0.095);
      break;
    case 'blackhole':
      layer(0, 0.93, 440, 32, 0.27, 0.15);
      air(0.1, 0.8, 940, 110, 0.17);
      break;
    case 'quickclaw':
      for (let i = 0; i < 3; i++) air(i * 0.09, 0.24, 450 + i * 330, 2900, 0.13);
      ping(0.24, 1320);
      break;
    case 'borrowed':
      notes([880, 440, 880, 440, 220], 0.14, 0.12);
      layer(0.39, 0.48, 128, 310, 0.17);
      break;
    case 'roulette':
      for (let i = 0; i < 7; i++) ping(0.013 * i * i, 820 + 70 * i, 0.09, 0.11);
      tap(188);
      break;
    case 'ui':
      ping(0, 740, 0.065, 0.067);
      break;
    default:
      notes([523, 659, 784], 0.065, 0.22, 0.1);
  }
  // The sweep and impact are mixed into the cached voice, with no timers.
  if (Object.hasOwn(POWER_META, key)) {
    const low = ['blackhole', 'melter', 'anchor', 'thunderburst'].includes(key);
    layer(0.09, 0.51, low ? 56 : 106, low ? 186 : 377, 0.14, 0.19);
    air(0.25, 0.36, 420, 5900, 0.12);
    layer(0.445, 0.68, low ? 138 : 198, low ? 36 : 51, 0.26, 0.003);
    air(0.445, 0.29, 4300, 185, 0.125);
    ping(0.46, low ? 196 : 392, 0.54, 0.083);
  }
  return data.slice(0, end);
}
export const sfx = {
  muted: false,
  volume: 0.8,
  ctx: null,
  cache: new Map(),
  voices: new Set(),
  init() {
    if (this.muted || this.failed) return;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!this.ctx) {
        const c = (this.ctx = new Audio({ latencyHint: 'interactive' }));
        this.output = c.createGain();
        this.output.gain.value = this.volume;
        const limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.ratio.value = 6;
        this.output.connect(limiter);
        limiter.connect(c.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.failed = true;
      this.ctx = null;
    }
  },
  play(key, gain = 1, pitch = 1) {
    const c = this.ctx;
    if (!c || this.muted || !this.volume || this.failed || c.state !== 'running') return;
    try {
      if (!this.cache.has(key)) {
        const data = instrument(key, c.sampleRate),
          buf = c.createBuffer(1, data.length, c.sampleRate);
        buf.copyToChannel(data, 0);
        this.cache.set(key, buf);
      }
      if (this.voices.size >= 10) {
        const oldest = this.voices.values().next().value;
        oldest.stop();
        this.voices.delete(oldest);
      }
      const source = c.createBufferSource(),
        level = c.createGain();
      source.buffer = this.cache.get(key);
      source.playbackRate.value = pitch;
      level.gain.value = gain;
      source.connect(level);
      level.connect(this.output);
      source.onended = () => {
        this.voices.delete(source);
        source.disconnect();
        level.disconnect();
      };
      this.voices.add(source);
      source.start();
    } catch {
      this.failed = true;
    }
  },
  playPower(key = 'shuffle') {
    this.play(key);
  },
  playClack(speed, timbre = 'plastic') {
    const u = Math.min(1, Math.abs(speed) / 18);
    this.play(timbre, 0.22 + 0.78 * u, 0.87 + 0.25 * u);
  },
  playFlick(force) {
    this.play('flick', 0.38 + 0.59 * force, 0.79 + 0.43 * force);
  },
  playThunder() {
    this.play('thunder');
  },
  playFall() {
    this.play('fall');
  },
  playRegen() {
    this.play('timeturner');
  },
  playWin() {
    this.play('win');
  },
};
