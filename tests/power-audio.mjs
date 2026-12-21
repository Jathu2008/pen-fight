import assert from 'node:assert/strict';
import { instrument } from '../src/audio.js';
import { POWER_KEYS } from '../src/data/powers.js';
import { definitions } from '../src/abilities/definitions.js';
import { sceneMs } from '../src/render/ultimate.js';

// Compare the timing and coarse spectral shape, independent of overall gain.
// Catches reused samples, or a large identical hit hiding small opening changes.
function signature(samples, rate) {
  const bins = new Float64Array(3 * Math.ceil(sceneMs / 50));
  let bass = 0,
    mid = 0;
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    const band = Math.floor((i * 20) / rate) * 3;
    bass += 0.064 * (sample - bass);
    mid += 0.34 * (sample - mid);
    bins[band] += bass * bass;
    bins[band + 1] += (mid - bass) ** 2;
    bins[band + 2] += (sample - mid) ** 2;
  }
  const rms = Math.sqrt(bins.reduce((a, b) => a + b, 0));
  return bins.map((x) => Math.sqrt(x) / rms);
}
const rate = 24000;
const entries = new Map();
let bytes = 0;
for (const key of POWER_KEYS) {
  assert.equal(definitions[key].audio, key);
  const samples = instrument(key, rate);
  assert.deepEqual(samples, instrument(key, rate));
  assert.ok(
    samples.every((v) => Number.isFinite(v) && Math.abs(v) < 0.82),
    key,
  );
  assert.ok(Math.abs(samples.at(-1)) < 0.001, key);
  const rms = Math.sqrt(samples.reduce((n, v) => n + v * v, 0) / samples.length);
  assert.ok(rms > 0.045 && rms < 0.12, key);
  bytes += samples.byteLength;
  const shape = signature(samples, rate);
  for (const [other, vector] of entries) {
    const similarity = shape.reduce((sum, v, i) => sum + v * vector[i], 0);
    assert.ok(similarity < 0.96, key + ' and ' + other + ' have similar envelopes: ' + similarity);
  }
  entries.set(key, shape);
}
for (const [key, variants] of [
  ['ringstealer', [0, 1, 2, 3, 4, 5, 6, 7]],
  ['roulette', [true, false, undefined]],
]) {
  const scores = variants.map((result) => instrument(key, rate, result));
  for (let i = 1; i < scores.length; i++) assert.notDeepEqual(scores[i], scores[i - 1]);
}
for (const key of ['block', 'arc', 'reverse']) {
  const fx = instrument(key, rate);
  assert.ok(fx.length < rate * 0.25 && fx.some((v) => Math.abs(v) > 0.02));
}
console.log(entries.size + ' power sounds passed, ' + bytes + ' PCM bytes for all guide previews');
