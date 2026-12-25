import * as fates from './ultimates/fates.js';
// Stateless cuts. The only outcome inputs are already public presentation data.
import { POWER_META } from '../data/powers.js';
import { art, sceneMs } from './ultimate.js';
import { at, grad, ink, milk, nib, poly, ease, smooth, noise, unit } from './ultimates/ink.js';
import { freezer, melter, thunder, thunderburst } from './ultimates/elements.js';
import { telesoul, hypnosis, sleeper, invisible, headstealer } from './ultimates/characters.js';
import { ringstealer } from './ultimates/gauntlet.js';
import { timeturner, borrowed, anchor, shield, roulette } from './ultimates/relics.js';
import { collaboration, silencer, blackhole, polarity } from './ultimates/forces.js';
import { dimension, pandora, berserker } from './ultimates/legends.js';
export const scenes = Object.freeze({
  ...fates,
  dimension,
  pandora,
  berserker,
  freezer,
  melter,
  thunder,
  thunderburst,
  telesoul,
  hypnosis,
  sleeper,
  invisible,
  headstealer,
  timeturner,
  borrowed,
  anchor,
  ringstealer,
  shield,
  roulette,
  collaboration,
  silencer,
  blackhole,
  polarity,
});
export { sceneMs };

// Shared opaque cinematic card with animated layers and a rounded silhouette.
export function cutIn(c, key, ms, w, h, lean = false, result, backdrop = false, weak = false) {
  const draw = scenes[key];
  if (!draw || ms <= 0 || ms >= sceneMs || w <= 0 || h <= 0) return;
  const t = ms / sceneMs,
    [sky, horizon, rim, beat, dx, dy] = art[key];
  const enter = ease(t / 0.17),
    leave = smooth((t - 0.72) / 0.28),
    open = enter * (1 - leave);
  const z = Math.min(w / 362, h / 252),
    b = Math.max(1,w / (2 * z) - 10),
    height = Math.max(1,Math.min(144, h / (2 * z) - 10));
  const y = Math.max(0.1,height * open);
  // A short held drawing on impact, while the camera and reveal keep moving.
  const u = t < beat ? t : beat + Math.max(0, t - beat - 0.038) * ((1 - beat) / (1 - beat - 0.038));
  const impact = key === 'ringstealer' && result === 0 ? 0 : unit(1 - Math.abs(t - beat) / 0.058);
  const push = 0.91 + 0.10 * enter + 0.04 * impact + 0.025 * leave;
  at(c, w / 2, h / 2, 0, z);
  c.globalAlpha = 1; // Solid illustration, including the opening and closing mask.
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  c.roundRect(-b,-y,b*2,2*y,Math.min(22,y,b));
  c.clip();
  c.fillStyle = grad(c, -height, height, sky, horizon, sky);
  c.fillRect(-b, -height, b * 2, height * 2);
  // Slowly moving tonal shapes behind the individual power artwork.
  c.save();c.globalAlpha*=.18;c.fillStyle=rim;
  for(let i=0;i<(lean?2:4);i++){const x=(i%2?1:-1)*(b*.64+12*Math.sin(t*2+i)), yy=(i-1.5)*58;c.beginPath();c.roundRect(x-48,yy-48,96,96,30);c.fill();}
  c.restore();
  if (impact > 0) {
    c.save();
    c.globalAlpha *= impact * 0.16;
    c.fillStyle = rim;
    c.fillRect(-b, -y, b * 2, y * 2);
    c.restore();
  }
  at(c, dx * (1 - enter), dy * (1 - enter) - 5, (1 - enter) * dx * 0.0015, push);
  draw(c, u, lean, result, weak);
  c.restore();
  const shade = c.createLinearGradient(-b, 0, b, 0);
  shade.addColorStop(0, ink + 'ba');
  shade.addColorStop(0.24, ink + '00');
  shade.addColorStop(0.76, ink + '00');
  shade.addColorStop(1, ink + 'ba');
  c.fillStyle = shade;
  c.fillRect(-b, -y, b * 2, y * 2);
  c.beginPath();c.roundRect(-b+1,-y+1,Math.max(0,b*2-2),Math.max(0,y*2-2),Math.min(20,Math.max(0,y-1),Math.max(0,b-1)));c.strokeStyle=rim;c.lineWidth=2;c.stroke();
  if (!backdrop && t > 0.31) {
    const show = ease((t - 0.31) * 6);
    at(c, 0, Math.min(y-19,height-24)+9*(1-show));
    c.globalAlpha *= show;
    c.font = '750 16px "Mona Sans",system-ui,sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    const title =
        key === 'roulette' && typeof result === 'boolean' && t >= 0.58
          ? result
            ? weak
              ? 'EXTRA MOVE'
              : 'LUCKY BREAK'
            : 'SHORT STRAW-ED'
          : POWER_META[key].name.toUpperCase(),
      width = Math.min(b*2-12,c.measureText(title).width+26);
    c.fillStyle='#101110';c.beginPath();c.roundRect(-width/2,-15,width,30,5);c.fill();
    c.strokeStyle=rim;c.lineWidth=1.2;c.stroke();c.fillStyle='#f0f2ed';
    c.fillText(title, 0, 0, Math.max(1,width-18));
    c.restore();
  }
  c.restore();
}
