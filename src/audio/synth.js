// Small offline mono synthesizer. One buffer per cue, no oscillators or timers
// in the render loop. All times in seconds, pitches in Hz, amplitude linear.
// Interpolate a 16 KiB sine table so complex cues stay cheap on first use.
const sine = Float32Array.from({ length: 4097 }, (_, i) => Math.sin((i * Math.PI) / 2048));
function wave(radians) {
  const x = radians * (2048 / Math.PI),
    k = Math.floor(x),
    index = k & 4095;
  return sine[index] + (x - k) * (sine[index + 1] - sine[index]);
}
export function synth(rate, seconds) {
  const pcm = new Float32Array(Math.ceil(rate * seconds));
  const tau = 2 * Math.PI;
  let seed = 5191,
    end = 0;
  function layer(at, duration, from, to, volume, attack, ratio, index, texture) {
    const offset = Math.round(at * rate);
    const n = Math.min(pcm.length - offset, Math.round(duration * rate));
    end = Math.max(end, offset + n);
    const rise = Math.max(1, Math.min(n - 1, attack * rate));
    const start = (tau * from) / rate,
      delta = (tau * (to - from)) / rate;
    let phase = 0,
      low = 0,
      slow = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const f = start + delta * t * (2 - t);
      const fall = (n - i) / (n - rise);
      const envelope = i < rise ? i / rise : fall * fall;
      let sample;
      if (texture) {
        // Difference of two low passes. Changing cutoff moves the band from
        // a soft, hollow rush to a brittle scrape without touching game RNG.
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = seed / 2147483648 - 1;
        const k = f / (1 + f);
        low += k * (white - low);
        slow += k * 0.25 * (low - slow);
        sample = (low - slow) * 2.4;
      } else {
        phase += f;
        // Decaying FM gives struck objects a bright attack and a clean tail.
        const decay = 1 - t;
        sample = index ? wave(phase + index * decay * decay * decay * wave(phase * ratio)) : wave(phase);
      }
      pcm[offset + i] += volume * sample * envelope;
    }
  }
  function tone(at, duration, from, to, volume, attack = 0.004, ratio = 0, index = 0) {
    layer(at, duration, from, to, volume, attack, ratio, index, false);
  }
  function air(at, duration, from, to, volume, attack = 0.003) {
    layer(at, duration, from, to, volume, attack, 0, 0, true);
  }
  function bell(at, pitch, duration, level, ratio = 2.7) {
    tone(at, duration, pitch, pitch * 0.998, level, 0.002, ratio, 1.3);
    tone(at, duration * 0.54, pitch * 1.507, pitch * 1.5, level * 0.32);
  }
  function knock(at, pitch, duration, level) {
    air(at, 0.023, 6200, 1200, level * 0.63, 0.001);
    tone(at, duration, pitch * 1.65, pitch, level, 0.001, 1.53, 1.6);
  }
  function finish(trimDb = 0) {
    let energy = 0,
      peak = 0;
    for (let i = 0; i < end; i++) {
      const v = pcm[i];
      energy += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    // Limit simultaneous layers and keep the softer passages intact.
    const level = Math.min(2.6, 0.81 / peak, 0.077 / Math.sqrt(energy / pcm.length));
    const gain = Math.min(0.81 / peak, level * 10 ** (trimDb / 20));
    for (let i = 0; i < end; i++) pcm[i] *= gain;
    return pcm.subarray(0, end);
  }
  return { tone, air, bell, knock, finish };
}
