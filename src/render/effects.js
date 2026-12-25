import {scenery} from './power-scenery.js';
import {sceneImpactParticles} from './gpu-scene.js';
import { nib, milk, ink, at, unit, path } from './ultimates/ink.js';
import { active } from '../game/roster.js';
import { lengthOf } from '../physics/body.js';
// Only committed human casts carry a reveal radius.
import { game, view } from '../runtime.js';
import { glyphs, symbol } from '../ui/icons.js';
import { cosmeticRandom } from './scene.js';
import {contactStyle} from './impact-style.js';
const pi = Math.PI,
  tau = 2 * pi;
const ease = (t) => 1 - (1 - t) ** 3;
function oval(c, x, y, w, h, color, rotation = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, rotation, 0, tau);
  c.fill();
}
function facet(c, x, y, r, angle, col) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(-r, 0);
  c.lineTo(0, -0.44 * r);
  c.lineTo(r, 0);
  c.lineTo(0, 0.44 * r);
  c.fill();
  c.fillStyle = '#ffffffa0';
  c.beginPath();
  c.moveTo(-r, 0);
  c.lineTo(0, -0.44 * r);
  c.lineTo(0.4 * r, 0);
  c.fill();
  c.restore();
}
export function spawnSparks(x, y, count, color, contact=null) {
  if (view.reduced) return;
  const out = game.state.particles,style=contactStyle(contact,color);
  for (let i = 0; i < count && out.length < (view.economy ? 12 : 45); i++) {
    const angleSeed=cosmeticRandom(),speedSeed=cosmeticRandom();
    const a = contact&&Number.isFinite(contact.angle)?contact.angle+(angleSeed-.5)*style.spread+(i%2?pi:0):(tau*(i+angleSeed*.5))/count,
      v = (1 + speedSeed * 3.4)*style.speed;
    out.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 1,
      decay: 0.048 + cosmeticRandom() * 0.034,
      size: (2 + v)*style.size,
      angle: a,
      color: i % 3 ? style.color : style.highlight,
      ...(i===0&&contact?{impact:{x,y,angle:Number.isFinite(contact.angle)?contact.angle:null}}:{}),
    });
  }
}
export function drawParticles() {
  const c = view.ctx;
  if(view.reduced)return;
  // Draw one short contact arc per burst, not a new emitter or simulation object.
  c.save();for(const p of game.state.particles){if(!p.impact||p.life<=.55)continue;const q=p.impact,r=(6+22*(1-p.life))/Math.max(.25,view.scale);c.globalAlpha=.35*(p.life-.55)/.45;c.strokeStyle=p.color;c.lineWidth=1/Math.max(.25,view.scale);c.beginPath();const angle=q.angle??0;c.arc(q.x,q.y,r,angle-.65,angle+.65);if(q.angle!==null){c.moveTo(q.x+r*Math.cos(angle+pi-.65),q.y+r*Math.sin(angle+pi-.65));c.arc(q.x,q.y,r,angle+pi-.65,angle+pi+.65);}c.stroke();}c.restore();
  if(sceneImpactParticles(c,game.state.particles,view.reduced))return;
  c.save();
  for (const p of game.state.particles) {
    c.globalAlpha = Math.max(0, p.life) ** 0.65;
    facet(c, p.x, p.y, p.size * Math.sqrt(p.life), p.angle + 1 - p.life, p.color);
  }
  c.restore();
}
// Trace only the two exterior arcs, so the shared lens has no seam or double tint.
export function outlineField(c, { left: a, right: b, radius: r }) {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  c.beginPath();
  if (d >= 2 * r || d === 0) {
    c.arc(a.x, a.y, r, 0, tau);
    if (d) {
      c.moveTo(b.x + r, b.y);
      c.arc(b.x, b.y, r, 0, tau);
    }
  } else {
    const angle = Math.atan2(b.y - a.y, b.x - a.x),
      gap = Math.acos(d / (2 * r));
    c.arc(a.x, a.y, r, angle + gap, angle + tau - gap);
    c.arc(b.x, b.y, r, angle + pi + gap, angle + 3 * pi - gap);
  }
  c.closePath();
}
function powerCircle(c, x, y, radius, key, opacity = 1, field = null) {
  const color = (glyphs[key] || glyphs.random)[0];
  c.save();
  c.globalAlpha *= opacity;
  if (field) outlineField(c, field);
  else {
    c.beginPath();
    c.arc(x, y, radius, 0, tau);
  }
  c.fillStyle = color + '28';
  c.fill();
  c.strokeStyle = '#252940';
  c.lineWidth = 3.5 / view.scale;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 1.7 / view.scale;
  c.stroke();
  c.setLineDash([3/view.scale,7/view.scale]);c.strokeStyle='#ffffffad';c.lineWidth=.8/view.scale;c.stroke();
  c.restore();
}
export function drawPowerPreviewsAndFX(preview=null) {
  const c = view.ctx;
  if(preview?.field){const a=active();if(a)powerCircle(c,a.x,a.y,preview.field.radius,preview.key,.85,preview.field);}
  if (game.state.phase === 'gravity_pick' && active()) {
    const { w, h } = game.state.bounds,
      m = 0.8 * lengthOf(active());
    c.save();
    c.beginPath();
    c.rect(m, m, w - 2 * m, h - 2 * m);
    c.fillStyle = '#5751de38';
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = '#382669';
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = '#fff3ad';
    c.setLineDash([15, 6]);
    c.stroke();
    c.restore();
  }
  for (const f of game.state.casts) {
    if (f.radius && game.clock < f.showUntil && f.turnSerial === game.state.turnSerial) {
      const alpha = view.reduced ? 1 : Math.min(1, (f.showUntil - game.clock) / 350);
      powerCircle(c, f.x, f.y, f.radius, f.key, alpha, f.field);
    }
  }
  for (const t of game.state.melter?.targets || []) {
    if (game.state.melter.showCircles) powerCircle(c, t.x, t.y, t.r, 'melter');
    const time = view.reduced ? 0 : game.clock * 0.003;
    if(game.state.melter.showCircles&&t.r>0){c.save();c.beginPath();c.arc(t.x,t.y,t.r,0,tau);c.clip();const heat=c.createRadialGradient(t.x,t.y,0,t.x,t.y,t.r);heat.addColorStop(0,'#ffdd7b85');heat.addColorStop(.62,'#c52e2070');heat.addColorStop(1,'#ff9d4588');c.fillStyle=heat;c.fillRect(t.x-t.r,t.y-t.r,2*t.r,2*t.r);c.strokeStyle='#ffd88b77';c.lineWidth=2/view.scale;for(let j=0;j<(view.economy?3:6);j++){c.beginPath();const y=t.y-t.r+2*t.r*(j+.5)/(view.economy?3:6);c.moveTo(t.x-t.r,y);c.quadraticCurveTo(t.x,y+Math.sin(time+j)*t.r*.2,t.x+t.r,y);c.stroke();}c.restore();}
    c.save();
    c.translate(t.x, t.y);
    if (view.vertical) c.rotate(-pi / 2);
    if(game.state.melter.showCircles&&Number.isFinite(game.state.melter.end)){c.save();c.scale(1/view.scale,1/view.scale);c.font='700 12px system-ui';c.textAlign='center';c.fillStyle='#fff0c2';c.strokeStyle='#50231b';c.lineWidth=3;c.strokeText(Math.max(0,(game.state.melter.end-game.clock)/1000).toFixed(1)+' s',0,-24);c.fillText(Math.max(0,(game.state.melter.end-game.clock)/1000).toFixed(1)+' s',0,-24);c.restore();}
    // Arc embers above each visible vent without using its hidden damage radius.
    if (!view.reduced) {
      for (let i = 0; i < (view.economy ? 4 : 10); i++) {
        const u = (time * 0.43 + i * 0.381 + t.player * 0.17) % 1;
        const dx = 74 * Math.sin(i * 2.4 + t.player);
        const height = 40 + 19 * (i % 5);
        const x = dx * u,
          y = -4 * height * u * (1 - u);
        const trail = Math.atan2(4 * height * (2 * u - 1), dx);
        const r = Math.sin(pi * u);
        oval(c, x, y, 14 * r, 4 * r, '#ff5629cc', trail);
        oval(c, x, y, 7 * r, 2 * r, '#fff1af', trail);
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        r = 4 * i;
      oval(c, r * Math.cos(a), 0.72 * r * Math.sin(a), 22 + 3 * Math.sin(a + time), 12, '#d95028ad', a);
      oval(c, r * Math.cos(a), 0.72 * r * Math.sin(a), 14, 6, '#ffa544df', a);
      oval(c, r * Math.cos(a), 0.72 * r * Math.sin(a), 6, 2.4, '#ffe4a1', a);
    }
    c.restore();
  }
}
// A ribbon of travelling beads, linked only to known source and destination.
function arc(c, a, b, u, col, bend) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1;
  c.save();
  for (let i = 0; i < (view.economy ? 5 : 11); i++) {
    const t = u - i * 0.032;
    if (t < 0 || t > 1) continue;
    const z = bend * 4 * t * (1 - t);
    oval(
      c,
      a.x + dx * t - (dy * z) / len,
      a.y + dy * t + (dx * z) / len,
      5 - i * 0.36,
      2.9 - i * 0.22,
      i ? col : '#fffef6',
      Math.atan2(dy, dx),
    );
  }
  c.restore();
}
export function ribbon(a, b, t, color) {
  arc(view.ctx, a, b, t, color, 13);
}
function electric(c, a, b, t) {
  c.save();
  c.translate(a.x, a.y);
  c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  const w = Math.hypot(b.x - a.x, b.y - a.y);
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 1; i < 9; i++) {
    const x = (i * w) / 9,
      y = Math.sin(12 * i * i + t * 6) * 10;
    c.lineTo(x, y);
    if (i === 5) {
      c.lineTo(x + 8, y + 14);
      c.lineTo(x, y);
    }
  }
  c.lineTo(w, 0);
  c.lineJoin = 'round';
  c.strokeStyle = '#d18238';
  c.lineWidth = 5;
  c.stroke();
  c.strokeStyle = '#fff5b1';
  c.lineWidth = 2.7;
  c.stroke();
  c.restore();
}
// Draw the effect on the desk from the recorded hit, never by re-running the query.
function contactCue(c, event, t, col) {
  const { key, to } = event;
  const u = unit(t * 1.7);
  if (!to) return;
  if (key === 'thunderburst') {
    at(c, to.x, to.y, view.vertical ? -pi / 2 : 0);
    const h = unit(1 - Math.abs(t - 0.66) * 2.65);
    c.globalAlpha *= h;
    path(
      c,
      'M-2 -252L-39 -119L-13 -127L-36 -48L-17 -62L0 0L-1 -79L-14 -72L9 -159L-16 -151L15 -252Z',
      milk,
      '#907ffa',
      3,
    );
    c.restore();
  } else if (key === 'telesoul') {
    for (const bend of [-31, -17, 6]) nib(c, event.x, event.y, to.x, to.y, 2, col, bend * (1 - t));
  } else if (key === 'ringstealer' || key === 'exchange') {
    arc(c, to, event, u, col, -34);
    if(key==='ringstealer'){const t2=unit(t*1.4),x=to.x+(event.x-to.x)*t2,y=to.y+(event.y-to.y)*t2;at(c,x,y,0);symbol('ringstealer',0,-12-18*Math.sin(pi*t2),20,c);c.restore();}
  } else if (key === 'collaboration') {
    arc(c, event, to, u, col, 28);
    arc(c, to, event, u, '#f8ead1', 28);
  } else if (key === 'polarity' || key === 'blackhole') {
    const pull = key === 'blackhole',
      a = pull ? to : event,
      b = pull ? event : to;
    for (const sign of [-1, 1]) nib(c, a.x, a.y, b.x, b.y, 4 * (1 - t), col, sign * 24);
  } else if (key === 'silencer') {
    at(c, to.x, to.y, to.angle);
    for (const sign of [-1, 1]) {
      nib(c, -23, -23 * sign, 23, 23 * sign, 7, ink);
      nib(c, -23, -23 * sign, 23, 23 * sign, 4, col);
    }
    c.restore();
  } else if (key === 'sleeper') {
    at(c, to.x, to.y, view.vertical ? -pi / 2 : 0);
    for (let i = 0; i < 3; i++)
      symbol('dream', -23 + i * 24, -10 - 26 * t + 6 * Math.sin(t * 5 + i * 2), 12 + 6 * i, c);
    c.restore();
  }
}
export function drawCast(c, event, t, scale = 1, vertical = false, reduced = false) {
  const { key, to } = event,
    col = glyphs[key]?.[0] || '#fdcf82';
  if (t < 0 || t >= 1) return;
  const pos = to || event;
  if(event.mastery){c.save();c.translate(pos.x,pos.y);if(vertical)c.rotate(-pi/2);c.scale(1/scale,1/scale);c.globalAlpha*=reduced?Math.min(1,(1-t)*3):Math.sin(pi*t);const r=reduced?34:18+ease(t)*58;c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();if(!reduced){for(let i=0;i<8;i++){const a=i*tau/8+t*pi/3;facet(c,Math.cos(a)*r,Math.sin(a)*r,5,a,col);}}symbol(key,0,0,28,c);c.fillStyle='#fff7cf';c.font='bold 10px system-ui';c.textAlign='center';c.fillText('MYTHIC',0,-r-8);c.restore();return;}
  if (key === 'block') {
    c.save();
    c.translate(pos.x, pos.y);
    if (vertical) c.rotate(-pi / 2);
    c.scale(1 / scale, 1 / scale);
    c.globalAlpha *= Math.min(1, (1 - t) * 5);
    c.translate(0, (vertical ? pos.x : pos.y) * scale < 55 ? 32 : -32);
    c.fillStyle = '#132235';
    c.beginPath();
    c.roundRect(-38, -11, 76, 22, 6);
    c.fill();
    symbol('shield', -26, 0, 15, c);
    c.fillStyle = '#b7f4ff';
    c.textAlign = 'center';
    c.font = 'bold 11px system-ui';
    c.fillText('Blocked', 8, 4);
    c.restore();
    return;
  }
  // A discarded cap follows its barrel axis beyond the desk. It has no hit body.
  const cap = key === 'headstealer' && to && event.length && !reduced;
  c.save();
  c.globalAlpha *= reduced ? 1 : Math.min(1, 0.25 + 9 * t, 3 * (1 - t));
  if (to && !reduced) {
    contactCue(c,event,t,col);
    const theme=scenery[key];
    if(theme&&key!=='hypnosis'){
      c.save();c.translate(to.x,to.y);c.strokeStyle=theme[2];c.lineWidth=1.8;c.globalAlpha*=Math.sin(pi*t)*.8;
      const n=view.economy?4:7;
      for(let i=0;i<n;i++){
        const a=i*tau/n+theme[0]*.47,r=12+27*t;
        c.beginPath();c.moveTo(Math.cos(a)*r,Math.sin(a)*r);c.lineTo(Math.cos(a+.18)*(r+8),Math.sin(a+.18)*(r+8));c.stroke();
      }
      c.restore();
    }
  }
  if (cap) {
    c.save();
    c.translate(to.x, to.y);
    c.rotate(to.angle);
    const travel = Math.hypot(view.DESK_W, view.DESK_H);
    c.translate(58 + travel * t * t * 2.4, -Math.sin(t * pi) * 39);
    c.rotate(8 * t);
    c.fillStyle = '#264472';
    c.beginPath();
    c.roundRect(-16, -6, 32, 12, 4);
    c.fill();
    c.fillStyle = '#d3e5f6';
    c.fillRect(-15, -5, 26, 2);
    c.restore();
  }
  c.translate(pos.x, pos.y);
  if (vertical) c.rotate(-pi / 2);
  c.scale(1 / scale, 1 / scale);
  const u = reduced ? 1 : Math.sin(pi * t);
  // The field identifies the affected region. A compact badge marks each confirmed contact.
  if (reduced || (to && !['melter', 'sleeper', 'blackhole', 'polarity'].includes(key)) || key === 'return') {
    const above = vertical ? pos.x : pos.y;
    const y = (above * scale < 65 && c === view.ctx ? 1 : -1) * (29 + u * 8);
    const lift=reduced?0:Math.sin(pi*t)*5;
    const size=24+3*u;
    c.fillStyle='#252940';c.beginPath();c.roundRect(-size/2,y-size/2+3-lift,size,size,8);c.fill();
    symbol(key, 0, y-lift, size, c);
  }
  c.restore();
}
export function drawActiveFX() {
  const c = view.ctx;
  for (const f of game.state.fxBolts) {
    c.save();
    c.globalAlpha = Math.max(0, f.life);
    if (!view.reduced) electric(c, { x: f.x1, y: f.y1 }, { x: f.x2, y: f.y2 }, 1 - f.life);
    c.restore();
  }
  for (const f of game.state.casts) {
    // A moving rival may be far from the original contact point by the release.
    // Track only confirmed, publicly visible hits. Removed caps follow their own path.
    let event = f;
    if (f.to && !f.mastery && ['polarity', 'blackhole', 'block'].includes(f.key)) {
      const q = game.state.pens.find((p) => p.player === f.to.player);
      if (!q || q.invisibleTurns || q.eliminated) continue;
      event = { ...f, to: q };
    }
    drawCast(c, event, (game.clock - f.start) / f.duration, view.scale, view.vertical, view.reduced);
  }
}
