import { powerSound } from './audio/powers.js';
import { POWER_META } from './data/powers.js';
// Offline, mono sound palette. Build each short instrument once, on demand.
// Local noise state keeps playback independent of the match random stream.
export function instrument(key, rate, result) {
  if (Object.hasOwn(POWER_META, key)) return powerSound(key, rate, result);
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
    // Contact and block confirmations should never replay an entire activation.
    case 'arc':
      air(0, 0.067, 7200, 880, 0.19);
      layer(0, 0.17, 984, 122, 0.18);
      air(0.041, 0.13, 2300, 185, 0.17);
      break;
    case 'block':
      tap(484, 0.091);
      ping(0.021, 723, 0.18, 0.103);
      break;
    case 'reverse':
      layer(0, 0.168, 587, 392, 0.137, 0.018);
      layer(0.023, 0.19, 392, 587, 0.105, 0.018);
      break;
    case 'return':
      layer(0, 0.22, 247, 740, 0.16, 0.06);
      ping(0.145, 988, 0.36);
      break;
    case 'ui':
      layer(0,.016,3400,800,.12,.001,1.6);layer(.001,.035,780,430,.10,.001);break;
    case 'ui-select':
      layer(0,.024,1000,580,.12,.001);ping(.012,880,.05,.065);break;
    case 'ui-confirm':
      ping(0,660,.075,.085);ping(.038,990,.085,.075);break;
    case 'ui-cancel':
      layer(0,.055,660,260,.095,.002);layer(0,.014,1900,500,.05,.001,1.4);break;
    default:
      notes([523, 659, 784], 0.065, 0.22, 0.1);
  }
  return data.slice(0, end);
}
export const sfx = {
  muted: false,
  volume: 0.8,
  volumes:{gameplay:1,cinematics:1,ui:1},
  category(key){return key==='ui'||key.startsWith('ui-')?'ui':Object.hasOwn(POWER_META,key)||key==='win'?'cinematics':'gameplay';},
  syncVolumes(){if(this.buses)for(const key of Object.keys(this.volumes))this.buses[key].gain.value=this.volumes[key];},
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
        this.buses=Object.fromEntries(Object.keys(this.volumes).map(key=>{const bus=c.createGain();bus.connect(this.output);return [key,bus];}));this.syncVolumes();
        this.output.connect(limiter);
        limiter.connect(c.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.failed = true;
      this.ctx = null;
    }
  },
  buffer(key, result) {
    // Bound the number of buffers even when the stolen count varies by match.
    const c = this.ctx;
    const cacheKey = result === undefined ? key : key + '/' + result;
    if (!this.cache.has(cacheKey)) {
      const rate = Object.hasOwn(POWER_META, key) ? Math.min(c.sampleRate, 24000) : c.sampleRate;
      const data = instrument(key, rate, result),
        buf = c.createBuffer(1, data.length, rate);
      buf.copyToChannel(data, 0);
      if (this.cache.size >= 48) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(cacheKey, buf);
    }
    return this.cache.get(cacheKey);
  },
  // Common contact sounds first, then powers; amortize synthesis over idle tasks.
  warmPowers(keys) {
    if (!this.ctx || this.muted || !this.volume || this.failed) return;
    const common=['flick','plastic','wood','rubber','metal','fall','win','arc','block','reverse','return','ui','ui-select','ui-confirm','ui-cancel'];
    const queue=this.warmQueue??(this.warmQueue=new Set());
    for(const key of [...common,...keys])if(key!=='roulette'&&key!=='ringstealer'&&!this.cache.has(key))queue.add(key);
    if(this.warming||!queue.size)return;
    this.warming=true;
    const schedule=fn=>globalThis.requestIdleCallback?requestIdleCallback(fn):setTimeout(fn,100);
    const warm=()=>{
      if(!queue.size||this.muted||!this.volume||this.failed){this.warming=false;return;}
      const key=queue.values().next().value;queue.delete(key);
      try{this.buffer(key);}catch{this.warming=false;return;}
      if(queue.size)schedule(warm);else this.warming=false;
    };
    schedule(warm);
  },
  // Fade out only the guide voice. Match sounds are independent.
  stopPreview() {
    const voice = this.preview;
    if (!voice) return;
    this.preview = null;
    const now = this.ctx.currentTime;
    voice.level.gain.setTargetAtTime(0, now, 0.005);
    voice.source.stop(now + 0.025);
  },
  play(key, gain = 1, pitch = 1, result) {
    const c = this.ctx;
    if (!c || this.muted || !this.volume || this.failed || c.state !== 'running') return;
    const category=this.category(key);if(!this.volumes[category])return;
    try {
      const buffer = this.buffer(key, result);
      if (this.voices.size >= 10) {
        const oldest = this.voices.values().next().value;
        oldest.stop();
        this.voices.delete(oldest);
      }
      const source = c.createBufferSource(),
        level = c.createGain();
      source.buffer = buffer;
      source.playbackRate.value = pitch;
      level.gain.value = gain;
      source.connect(level);
      level.connect(this.buses?.[category]||this.output);
      source.onended = () => {
        if (this.preview?.source === source) this.preview = null;
        this.voices.delete(source);
        source.disconnect();
        level.disconnect();
      };
      this.voices.add(source);
      source.start();
      return { source, level };
    } catch {
      this.failed = true;
    }
  },
  playPower(key = 'shuffle', result) {
    // Guide previews use the default score, including the six-stone demo.
    return this.play(key, 1, 1, result);
  },
  previewPower(key) {
    this.stopPreview();
    this.preview = this.playPower(key);
  },
  playClack(speed, timbre = 'plastic') {
    const u = Math.min(1, Math.abs(speed) / 18);
    this.play(timbre, 0.22 + 0.78 * u, 0.87 + 0.25 * u);
  },
  playFlick(force) {
    this.play('flick', 0.38 + 0.59 * force, 0.79 + 0.43 * force);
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
