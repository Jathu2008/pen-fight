import { pick } from '../runtime.js';
import { surfaces } from '../data/desks.js';

function randomStream(seed) {
  let x = seed | 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) | 0;
    return (x >>> 0) / 4294967296;
  };
}
// One neutral material until individual surface physics are designed.
const neutral = Object.freeze({ mu: 0.23, grain: 0, grip: 'Standard', features: Object.freeze([]) });
function makeSurface(profile = pick(surfaces), seed = Math.floor(Math.random() * 4294967296)) {
  return { ...profile, ...neutral, seed, note: 'Standard physics across all desks.' };
}
export { makeSurface, randomStream, neutral };
