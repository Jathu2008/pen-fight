import { game, view } from '../runtime.js';
import {
  at,
  star,
  rays,
  path,
  poly,
  oval,
  glow,
  unit,
  ease,
  noise,
  sin,
  cos,
  tau,
  milk,
  gold,
} from './ultimates/ink.js';
import { light } from './models.js';
import { paintPenShowcase } from './pen-showcase.js';

// A local 180-unit stage on placement and a wide trophy stage on victory.
// No match RNG, input locks or callbacks into turn processing.
export function flourish(c, i, t, win = false) {
  if (t <= 0 || t >= 1) return;
  const col = light(i),
    u = ease(t),
    a = t * tau,
    n = view.economy ? 10 : 20;
  c.save();
  c.globalAlpha *= Math.min(1, t * 6, (1 - t) * 4);
  c.lineJoin = 'round';
  const ring = (x, y, r, h = r, w = 0.8) => oval(c, x, y, r, h, null, col, w);
  const line = (pts, w = 1, color = col) => poly(c, pts, null, color, w);
  const sides = [-1, 1];
  switch (i) {
    case 0: // Velocity: afterburners / meteor race
      for (let j = 0; j < n; j++) {
        const x = -120 + 240 * ((t * 1.6 + noise(j)) % 1),
          y = (noise(j + 6) - 0.5) * 64;
        const z = win ? y + x * 0.46 : y;
        poly(c, [x, z, x - 56, z - (win ? 26 : 0), x - 8, z + 2], j % 2 ? col : milk);
        star(c, x, z, win ? 4 : 2);
      }
      break;
    case 1: // Origin: a single droplet / fountain
      for (let j = 0; j < 5; j++) {
        const f = (t + j * 0.2) % 1;
        ring(0, 6, 95 * f, 28 * f, 1.6 * (1 - f));
      }
      if (win)
        for (let j = 0; j < n; j++) {
          const k = (t + noise(j)) % 1;
          oval(c, (j % 2 ? -1 : 1) * (35 + 57 * k), 38 - 320 * k * (1 - k), 2, 4, col);
        }
      else oval(c, 0, -43 + 47 * u, 3, 6, milk);
      break;
    case 2: // Titan: rising basalt / iron gates
      for (const side of sides)
        for (let j = 0; j < 7; j++) {
          const x = side * (win ? 58 + j * 7 : 11 * j),
            y = win ? 55 - (110 - j * 10) * u : 32 - (10 + noise(j) * 27) * u;
          poly(c, [x - 4, 54, x - 4, y, x, y - 6, x + 4, y, x + 4, 54], '#25243b', col, 0.75);
          star(c, x, y - 6, 3);
        }
      break;
    case 3: // Monarch: coronets rise / royal sunburst
      if (win) rays(c, 0, 0, 113 * u, 27, '#ffbf555e', a * 0.09);
      for (const s of win ? sides : [0]) {
        at(c, s * 68, 13 - 34 * u + 0.8 * sin(a), s * 0.23, win ? 1 : 0.73);
        path(c, 'M-19 -9L-9 -1L0 -16L9 -1L19 -9L14 8H-14ZM-13 11H13V14H-13Z', gold, milk, 0.8);
        star(c, 0, -16, 6);
        c.restore();
      }
      break;
    case 4: // Phantom: wraiths cross / twin veils unfold
      for (const s of sides) {
        at(c, s * (win ? 42 + 34 * u : 84 - 64 * u), sin(a) * 8, s * 0.22, s, 1);
        path(
          c,
          'M-22 31Q-12 17 -14 0Q-12 -26 0 -24Q15 -21 13 1L26 29L8 15L0 30L-6 14Z',
          '#8d5fdb99',
          col,
          1.3,
        );
        path(c, 'M-9 -8L-2 -3L-8 -4ZM9 -8L2 -3L8 -4Z', milk);
        c.restore();
      }
      if (win) for (let j = 0; j < 9; j++) ring(0, 0, 52 + j * 5, 32 + sin(a + j) * 9);
      break;
    case 5: // Eclipse: transit / solar corona
      if (win) rays(c, 0, 0, 116, 49, col + '99', a * 0.2);
      const r = win ? 37 : 21;
      oval(c, 0, 0, r, r, milk);
      oval(c, (win ? 5 : 60) * cos(a * 0.6), 0, r, r, '#100b24', col, 1);
      for (const s of sides) {
        at(c, 0, 0, s * (0.3 + t * 0.3));
        ring(0, 0, 83, 9);
        star(c, 82 * s, 0, 5);
        c.restore();
      }
      break;
    case 6: // Aurora: spectral curtains / dancing northern sky
      for (let j = 0; j < 65; j++) {
        const x = j * 3 - 96,
          h = sin(x * 0.07 + a) * (win ? 28 : 12) + sin(x * 0.16 + a) * 6;
        line([x, h + 14, x + 6, h - (win ? 44 : 22)], 2, j % 3 ? '#6affa888' : '#98bcff99');
        if (win) star(c, x, h + 14, 2.6 * noise(j));
      }
      break;
    case 7: // Ronin: sword draw / crossed blades
      for (const s of win ? sides : [1]) {
        at(c, 0, 0, s * (win ? 0.55 : -0.23));
        poly(c, [-108, 2, -66, -3, 112 * u - 5, -1, 204 * u - 103, 1, -68, 4], col);
        star(c, 191 * u - 95, 0, 10);
        c.restore();
      }
      if (win)
        for (let j = 0; j < n; j++)
          star(c, sin(j * 7) * 86, 94 * ((noise(j) + t) % 1) - 47, 3, '#ff8787', a + j);
      break;
    case 8: // Vanguard: shield wall / banners
      for (const s of sides)
        for (let j = 0; j < 3; j++) {
          at(c, s * (win ? 56 + j * 18 : 94 - 23 * u + j * 8), -18 + j * 11, 0, win ? 0.9 : 0.6);
          path(
            c,
            win ? 'M-8 -36H8V33L0 24L-8 33Z' : 'M-12 -10L0 -15L12 -10V4L0 16L-12 4Z',
            '#335789',
            col,
            1.3,
          );
          line([-7, -7, 0, 2 + 4 * sin(a + j), 7, -7], 2, milk);
          c.restore();
        }
      break;
    case 9: // Mirage: lateral reflections / folding prism
      for (let j = 0; j < 6; j++) {
        at(c, 0, 0, win ? a * 0.4 + j * 0.32 : 0);
        const x = win ? 0 : sin(a + j * 0.32) * 41,
          w = win ? 84 : 47;
        line([x - w, 0, x, -12 - j * 3, x + w, 0, x, 12 + j * 3, x - w, 0], 1, j % 2 ? milk : col);
        c.restore();
      }
      break;
    case 10: // Oracle: star chart / turning compass
      for (let j = 0; j < (win ? 12 : 6); j++) {
        const b = a * 0.2 + (j * tau) / (win ? 12 : 6),
          x = 80 * cos(b),
          y = (win ? 42 : 25) * sin(b);
        line([0, 0, x, y], 0.6);
        star(c, x, y, win ? 7 : 4, milk, b);
      }
      if (win) {
        ring(0, 0, 80, 42);
        ring(0, 0, 85, 45);
      }
      break;
    case 11: // Sovereign: golden steps / laurel wreath
      for (const s of sides)
        for (let j = 0; j < 10; j++) {
          const b = j * 0.24;
          at(
            c,
            s * (win ? 76 * sin(b) : 8 * j),
            win ? 40 * cos(b) : 16 - 4 * j,
            s * b,
            unit(t * 4 - j * 0.14),
          );
          path(c, win ? 'M0 0Q-19 -3 -16 -16Q-5 -16 0 0Z' : 'M-4 -1L5 -6V0L-4 5Z', gold, milk, 0.6);
          c.restore();
        }
      break;
    case 12: // Spectre: ghost train / spirit spiral
      for (let j = 0; j < n; j++) {
        const k = j / n,
          b = a - k * 4;
        const x = win ? 83 * cos(b) : 177 * (t - 0.5) - k * 55,
          y = win ? 39 * sin(2 * b) : 17 * sin(b * 2);
        glow(c, x, y, 12 * (1 - k) + 1, col);
        oval(c, x, y, 3 * (1 - k), 3 * (1 - k), milk);
      }
      break;
    case 13: // Requiem: sound waves / floating score
      for (let j = 0; j < 45; j++) {
        const x = j * 4 - 88,
          h = 4 + 23 * Math.abs(sin(a * 2 + j * 0.23) * cos(j * 0.53));
        if (!win) line([x, -h, x, h], 2, j % 2 ? col : milk);
        else if (j % 4 === 0) {
          at(c, x, 50 - 100 * ((t + noise(j)) % 1), 0.24);
          path(c, 'M0 0V-12L7 -9L1 -9V0Z', milk);
          oval(c, -2, 0, 3, 2, col);
          c.restore();
        }
      }
      break;
    case 14: // Legacy: sprout / full canopy
      for (const s of sides) {
        const pts = [];
        for (let j = 0; j < 16; j++) {
          const b = j * 0.145 * u,
            x = s * (win ? 78 * sin(b) : j * 5 * u),
            y = win ? 43 * cos(b) : 7 - 18 * sin(b * 2);
          pts.push(x, y);
          at(c, x, y, s * b, unit(3 * t - j * 0.08));
          path(c, 'M0 0Q-9 -1 -7 -9Q1 -6 0 0Z', j % 2 ? col : '#55be93');
          c.restore();
        }
        line(pts, 1.4);
      }
      break;
    case 15: // Nova: collapsing star / fireworks
      for (const s of win ? sides : [0]) {
        const x = s * 62,
          y = -14 + sin(a) * 7;
        glow(c, x, y, 32, col);
        rays(c, x, y, win ? 52 * u : 85 * (1 - u), 19, col, a * 0.14);
        star(c, x, y, win ? 14 : 4 + 15 * u, milk, a * 0.2);
        if (win)
          for (let j = 0; j < n; j++)
            star(c, x + 35 * u * cos(j * 5), y + 35 * u * sin(j * 5) + 25 * t * t, 3, col);
      }
  }
  c.restore();
}
let previewFrame;
export function previewMythic(c, p, paint) {
  cancelAnimationFrame(previewFrame);
  paint(1);
  if (view.reduced || p.tier !== 'mythic') return;
  const start = performance.now();
  function step(now) {
    if (!c.canvas.isConnected || !c.canvas.offsetWidth) return;
    const t = unit((now - start) / 1350);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    at(c, c.canvas.width / 2, c.canvas.height / 2, 0, 7);
    c.globalAlpha *= .32;
    flourish(c, p.spec.index, t);
    c.restore();
    paint(t);
    if (t < 1) previewFrame = requestAnimationFrame(step);
  }
  previewFrame = requestAnimationFrame(step);
}
export function intro(p) {
  if (!view.reduced && p.tier === 'mythic') {
    p.entrance = game.clock;
    game.state.introUntil = game.clock + 1350;
  }
}
let finaleFrame;
export function finale(winner,winners=winner?[winner]:[]) {
  const el=document.getElementById('mythic-finale'),model=document.getElementById('victory-pen');
  if(!el?.getContext||!model?.getContext)return;
  cancelAnimationFrame(finaleFrame);model.hidden=!winner;
  const animated=!!winner&&!view.reduced&&!document.hidden&&document.documentElement.dataset.motionSpeed!=='instant'&&!matchMedia('(prefers-reduced-motion: reduce)').matches,sparkles=animated&&winner.tier==='mythic';
  el.hidden=!sparkles;if(!winner)return;
  const portrait=model.getContext('2d'),c=el.getContext('2d');
  // Render both winning teammates using the same model renderer, not duplicate portraits.
  const team=winners.length>1?winners:null,tiles=team?.map(()=>{const tile=model.ownerDocument.createElement('canvas');tile.width=Math.floor(model.width/team.length);tile.height=model.height;return tile;});
  function paint(progress){portrait.clearRect(0,0,model.width,model.height);if(!tiles){paintPenShowcase(portrait,winner,progress);return;}tiles.forEach((tile,i)=>{const ctx=tile.getContext('2d');ctx.clearRect(0,0,tile.width,tile.height);paintPenShowcase(ctx,team[i],progress);portrait.drawImage(tile,i*tile.width,0);});}
  if(!animated){paint(1);return;}
  paint(0);const start=performance.now(),duration=sparkles?3100:1450;
  let settled=false,last=-Infinity;
  function draw(now){
    if(!model.isConnected||!model.offsetWidth||document.getElementById('overlay-result')?.classList.contains('hidden'))return;if(document.hidden){el.hidden=true;paint(1);return;}
    if(view.reduced){el.hidden=true;paint(1);return;}
    const t=unit((now-start)/duration);
    if(now-last<(view.economy?33:15)&&t<1){finaleFrame=requestAnimationFrame(draw);return;}last=now;
    if(!settled){const pose=unit((now-start)/(sparkles?1700:1300));paint(pose);settled=pose===1;}
    if(sparkles){
      const w=Math.max(1,Math.round(el.offsetWidth*(view.economy?1:1.5))),h=Math.max(1,Math.round(el.offsetHeight*(view.economy?1:1.5)));
      if(el.width!==w||el.height!==h){el.width=w;el.height=h;}
      c.clearRect(0,0,w,h);at(c,w/2,h*.38,0,w/193,h/143);flourish(c,winner.spec.index,t,true);c.restore();
    }
    if(t<1)finaleFrame=requestAnimationFrame(draw);else if(!settled)paint(1);
  }
  finaleFrame=requestAnimationFrame(draw);
}
