import { flourish } from '../render/mythic.js';
import { model } from './models.js';
import { drawPenMesh,gameplayMeshLow } from './pen-mesh-renderer.js';
import { PREVIEW_ELEVATION, screenAnchor } from './projection.js';
import {nativeShadows} from './gpu-scene.js';
import {lightProfiles,lightingFrame,lightAt} from './scene-lighting.js';
import {entrancePose,impactPose,fallingPose} from './motion-pose.js';
import { game, view } from '../runtime.js';
import { bodyOffset, moving, sizeOf } from '../physics/body.js';
import { clamp, inside } from '../physics/geometry.js';
import { roundRect } from './scene.js';
import { labels } from '../ui/status.js';

// Same artwork for the desk and setup preview. Positive x is the writing end.
// Finishes paint the barrel only. No changes to strike bounds or inertia.
function coat(c, p, L, W) {
  if (!p.capless) return;
  const radius = W * 0.46,
    left = -L / 2 + 13,
    right = L / 2 - (p.capless ? 11 : p.spec.cap || 10);
  const width = right - left;
  c.save();
  c.translate(left, 0);
  c.beginPath();
  c.roundRect(0, -radius, width, radius * 2, 1);
  c.clip();
  if (p.capless) {
    const phase = p.rollAngle || 0;
    for (let i = 0; i < 3; i++) {
      const a = phase + (i * Math.PI * 2) / 3;
      if (Math.cos(a) < 0) continue;
      c.fillStyle = ['#fffbe2', '#141f32', '#ffb962'][i];
      c.fillRect(0, Math.sin(a) * radius - 1, width, 2);
    }
  }
  c.restore();
}

function finishBarrel(p, L, W, c = view.ctx) {
  model(p, L, W, c);
}
function drawPen(pen,light,preview=null) {
  const L = pen.spec.length - (pen.capless ? pen.spec.loss : 0);
  const W = pen.spec.width;
  const baseScale = sizeOf(pen);
  const u = pen.eliminated ? pen.fallProgress : 0;
  const {t,drop,spin,alpha}=fallingPose(pen);
  if (pen.eliminated && pen.fallProgress >= 1) return;

  const activeControlId = game.state.controlledPlayer || game.state.turn;

  if (pen.invisibleTurns) return;
  view.ctx.save();
  view.ctx.globalAlpha *= alpha;
  const fall = pen.fall;
  const groundDrop=view.renderer==='2d'?drop:0;
  view.ctx.translate(
    pen.x + (fall?.vx || 0) * t + (view.vertical ? groundDrop : 0),
    pen.y + (fall?.vy || 0) * t + (view.vertical ? 0 : groundDrop),
  );
  if (pen.tip) {
    const { x, y, nx, ny, pitch, rate } = pen.tip;
    const axis = Math.atan2(ny, nx);
    view.ctx.translate(x - pen.x, y - pen.y);
    view.ctx.rotate(axis);
    view.ctx.scale(Math.hypot(0.058, Math.cos(pitch + rate * t)), 1);
    view.ctx.rotate(-axis);
    view.ctx.translate(pen.x - x, pen.y - y);
  }
  if (!pen.eliminated && !view.economy && !view.reduced && Math.hypot(pen.vx, pen.vy) > 5) {
    const c = view.ctx;
    for (let i = 1; i <= 3; i++) {
      c.save();
      c.translate(-pen.vx * i * 0.62, -pen.vy * i * 0.62);
      c.rotate(pen.angle - (pen.omega||0) * i * 0.62);
      c.scale(baseScale,baseScale);c.translate(bodyOffset(pen),0);
      c.globalAlpha *= Math.min(0.12,Math.max(0,Math.hypot(pen.vx,pen.vy)-5)*0.012) * (4 - i)/3;
      c.fillStyle = pen.colorAccent;
      roundRect(c, -L / 2, -W / 2, L, W, W / 2);
      c.fill();
      c.restore();
    }
  }
  // Lift is decorative and only used by committed relocation animation.
  const lift=pen.visualLift||0;
  view.ctx.rotate(pen.angle + spin);
  view.ctx.scale(baseScale / (1 + drop / 270), baseScale / (1 + drop / 270));
  view.ctx.translate(bodyOffset(pen), 0);

  const state = game.state,
    mine = ['aim', 'ai_thinking', 'ai_lineup'].includes(state.phase) && activeControlId === pen.player;
  const picked = state.phase === 'select_target' && state.picks.some(q=>q.player===pen.player);
  const row=preview?.rows.find(q=>q.player===pen.player);
  const target=!!(row?.eligible&&['one','choice','all','area'].includes(preview.target));
  const excluded=!!(row&&!row.eligible&&row.reason!=='Caster'&&['one','choice','all','area'].includes(preview.target));
  if(excluded&&!pen.eliminated){const c=view.ctx;c.save();c.fillStyle='#29374766';roundRect(c,-L/2-4,-W/2-4,L+8,W+8,W/2+4);c.fill();c.strokeStyle='#e2e8f09c';c.lineWidth=1.5/Math.max(.001,view.scale*baseScale);c.setLineDash([5,4]);c.stroke();c.restore();}
  const movingAlly = state.phase === 'collab_move' && !state.collabMovedIds.includes(pen.player);
  if (!pen.eliminated && (mine || picked || target || movingAlly)) {
    const c = view.ctx;
    const color = picked
      ? '#67f4b4'
      : target
        ? (row?.guarded?'#f6c66d':'#8df2bb')
        : movingAlly
          ? '#9ee7ff'
          : state.controlledPlayer
            ? '#d9afff'
            : pen.colorAccent;
    c.save();
    c.fillStyle = color + (mine?'25':'45');
    roundRect(c, -L / 2 - 7, -W / 2 - 6, L + 14, W + 12, W / 2 + 6);
    c.fill();
    if(target||picked){c.lineWidth=2.4/Math.max(.001,view.scale*baseScale);c.strokeStyle='#18211ee0';c.stroke();c.lineWidth=1.2/Math.max(.001,view.scale*baseScale);c.strokeStyle=color;if(row?.guarded)c.setLineDash([4,3]);c.stroke();c.setLineDash([]);}
    if(mine){c.lineWidth=2/Math.max(.001,view.scale*baseScale);c.strokeStyle='#17222dd9';c.stroke();c.lineWidth=1/Math.max(.001,view.scale*baseScale);c.strokeStyle='#fffde8';c.stroke();}
    for (let sign of [-1, 1]) {
      c.save();
      c.translate(sign * (L / 2 + 9), 0);
      c.scale(sign, 1);
      c.fillStyle = color;
      c.strokeStyle = '#213244bb';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-5, 0);
      c.lineTo(5, -7);
      c.lineTo(5, 7);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
    c.restore();
  }

  if ((!pen.eliminated || u < 0.38) && !nativeShadows(view.ctx)) {
    view.ctx.save();
    view.ctx.globalAlpha *= Math.max(0, 1 - (u / 0.38) ** 0.7) * Math.max(0, Math.cos(pen.tip?.pitch || 0));
    if (!inside(pen)) {
      view.ctx.translate(-bodyOffset(pen), 0);
      view.ctx.rotate(-pen.angle);
      view.ctx.beginPath();
      view.ctx.rect(-pen.x, -pen.y, view.DESK_W, view.DESK_H);
      view.ctx.clip();
      view.ctx.rotate(pen.angle);
      view.ctx.translate(bodyOffset(pen), 0);
    }
    castShadow(view.ctx, L, W, pen.angle, pen.capless, pen);
    view.ctx.restore();
  }
  if (view.renderer !== '2d') {
    drawArenaMesh(pen, t, drop, lift, spin, baseScale,light);
  } else {
    // A slight camera-facing lift, separate from the grounded shadow.
    if (lift) {
      view.ctx.translate(0, -lift);
      view.ctx.scale(1 + lift * 0.005, 1 + lift * 0.005);
    }
    if (pen.spec.rear) view.ctx.rotate(Math.PI);
    if (!view.reduced && !pen.eliminated && pen.entrance != null && game.clock - pen.entrance < 1350)
      flourish(view.ctx, pen.spec.index, (game.clock - pen.entrance) / 1350);
    drawBarrel(pen, L, W);
    if (!view.economy || pen.capless || pen.flow || pen.compression) finishLight(pen, L, W);
  }
  // Player ID tag
  view.ctx.rotate(-pen.angle - (view.vertical ? Math.PI / 2 : 0));
  if (!pen.eliminated) labels.push(pen);
  view.ctx.restore();
}

function drawArenaMesh(pen, t, drop, lift, spin, size, light=lightingFrame(game.state,game.clock,view)) {
  const c = view.ctx;
  const angle = pen.angle + spin + (pen.spec.rear ? Math.PI : 0);
  const co = Math.cos(angle), si = Math.sin(angle);
  const offset = bodyOffset(pen) * (pen.spec.rear ? -1 : 1);
  const fall = pen.fall;
  const x = pen.x + (fall?.vx || 0) * t + co * offset;
  const y = pen.y + (fall?.vy || 0) * t + si * offset;
  const yaw = angle + (view.vertical ? Math.PI / 2 : 0);
  const tip = pen.tip;
  const impact=impactPose(pen,view.reduced);
  const fallPose=fallingPose(pen);
  const roll = (pen.capless ? -(pen.rollAngle || 0) : -impact.roll) + (view.reduced ? 0 : fallPose.roll);
  const entrance = !view.reduced && pen.tier === 'mythic' && !pen.eliminated && pen.entrance != null
    ? clamp((game.clock - pen.entrance) / 1350, 0, 1) : 1;
  const intro=entrancePose(entrance,pen.spec.index);
  const charge=entrance<1?intro.charge*.98:0;
  if (charge) flourish(c, pen.spec.index, entrance);

  c.save();
  screenAnchor(c, view, x, y);
  const scale = view.scale * size / (1 + drop / 270);
  c.scale(scale, scale);
  const elevation=view.cameraTransition?.current??view.elevation??PREVIEW_ELEVATION;
  const screenDrop=drop*Math.max(.12,Math.cos(elevation*Math.PI/180));
  c.translate(0,screenDrop);

  const options = {
    yaw, elevation, lighting:light, powerLight:lightAt(light,x/view.DESK_W,y/view.DESK_H), roll:roll+intro.roll+(pen.visualRoll||0),
    shadowStrength:pen.eliminated?Math.max(0,1-(pen.fallProgress/.38)**.7):1,
    shadowDrop:screenDrop,
    height: pen.spec.width * 0.45 + lift + intro.lift,
    pitch: tip ? tip.pitch + tip.rate * t : (view.reduced?0:fallPose.pitch)+intro.pitch+impact.pitch+(pen.visualPitch||0),
    charge,
    low: gameplayMeshLow(pen,scale,view.pixelRatio,view.economy,view.quality),
  };
  if (tip) {
    options.nx = tip.nx * co + tip.ny * si;
    options.ny = tip.ny * co - tip.nx * si;
    const dx = tip.x - pen.x, dy = tip.y - pen.y;
    options.pivotX = dx * co + dy * si - offset;
    options.pivotY = dy * co - dx * si;
  }
  if ((!moving(pen) || (options.low && !pen.capless)) && !light.lights.length && !lift && !charge && entrance===1 && !pen.eliminated)
    options.cacheRatio = scale * view.pixelRatio;
  drawPenMesh(c, pen, options);
  c.restore();
}

// A damped axial ink displacement reacts to accelerations, not absolute speed.
function updateInk(p, dt) {
  const axial = (p.spec.rear ? -1 : 1) * (p.vx * Math.cos(p.angle) + p.vy * Math.sin(p.angle));
  const drive = clamp((p.lastFlow || 0) - axial, -24, 24);
  p.lastFlow = axial;
  p.flowV = ((p.flowV || 0) + drive * 0.13 - (p.flow || 0) * 0.23 * dt) * Math.exp(-0.22 * dt);
  p.flow = clamp((p.flow || 0) + p.flowV * dt, -6, 6);
  if (!moving(p)) {
    p.compression = p.flow = p.flowV = p.lastFlow = 0;
  }
  if (p.compression) p.compression = Math.max(0, p.compression - 0.09 * dt);
}
function finishLight(p, L, W) {
  const id = p.spec.id,
    h = L / 2,
    artAngle = p.angle + (p.spec.rear ? Math.PI : 0),
    screen = artAngle + (view.vertical ? Math.PI / 2 : 0);
  const clear = (!p.tier || p.tier === 'standard') && ['normal', 'speed', 'white', 'spectre'].includes(id);
  const metal = ['jotter', 'mesh', 'ten'].includes(id);
  const lamp = game.state.surface.kind === 'night';
  const dx = view.DESK_W * (lamp ? 0.29 : 0.12) - p.x,
    dy = view.DESK_H * (lamp ? 0.22 : -0.4) - p.y;
  const incidence = Math.sin(Math.atan2(dy, dx) - artAngle);
  const y = incidence * W * 0.29;
  view.ctx.save();
  view.ctx.beginPath();
  view.ctx.roundRect(-h + 1, -W * 0.42, L - 2, W * 0.84, W / 2);
  view.ctx.clip();
  if (clear) {
    const x = -h + 19;
    view.ctx.fillStyle = '#e4f2ff40';
    view.ctx.fillRect(x, -2.6, L * 0.42, 4.9);
    const ink = view.ctx.createLinearGradient(0, -1.7, 0, 1.5);
    const tint = {
      white: ['#dddccc', '#fffef2', '#bcbfb4'],
      gold: ['#996822', '#ffe196', '#aa711c'],
      silver: ['#92959c', '#eeeef2', '#737984'],
    }[id] || ['#182233', '#40506b', '#121923'];
    ink.addColorStop(0, tint[0]);
    ink.addColorStop(0.35, tint[1]);
    ink.addColorStop(1, tint[2]);
    const pos = x + 10 + (view.reduced ? 0 : p.flow || 0);
    view.ctx.fillStyle = ink;
    view.ctx.fillRect(pos, -1.55, L * 0.42 - pos + x, 3.1);
    view.ctx.fillStyle = '#f7fcffaf';
    view.ctx.fillRect(pos, -1.4, 0.9, 2.8);
    // Two refracted bands follow the curved clear sleeve.
    view.ctx.fillStyle = '#46577266';
    view.ctx.fillRect(x, 1.9, L * 0.4, 0.75);
    view.ctx.fillStyle = '#f8ffffa1';
    view.ctx.fillRect(x, -2.6, L * 0.4, 0.68);
  }
  const mid = (Math.cos(screen + 0.3) * 0.25 + 0.5) * L - h;
  const sheen = view.ctx.createLinearGradient(mid - 27, -4, mid + 22, 4);
  sheen.addColorStop(0, '#fff0');
  sheen.addColorStop(0.42, metal ? '#fff9' : '#ffffff36');
  sheen.addColorStop(0.48, '#ffffff14');
  sheen.addColorStop(1, '#fff0');
  view.ctx.fillStyle = sheen;
  view.ctx.fillRect(-h, -W / 2, L, W);
  view.ctx.fillStyle = lamp ? '#ffedc3af' : metal ? '#ffffffe0' : '#ffffff83';
  if (!p.tier || p.tier === 'standard') view.ctx.fillRect(-h + 4, y, L - 8, metal ? 1.15 : 0.66);
  if (p.capless) {
    view.ctx.fillStyle = '#ffffff9f';
    view.ctx.fillRect(-h + 2, Math.sin(p.rollAngle || 0) * W * 0.38, L - 6, 1.1);
  }
  view.ctx.restore();
  if (p.compression && id === 'heavy' && !view.reduced) {
    view.ctx.fillStyle = '#28303dbd';
    view.ctx.beginPath();
    view.ctx.roundRect(h - 44, -W / 2 - p.compression, 31, W + 2 * p.compression, 3);
    view.ctx.fill();
  }
}

const sprites = new Map();
const shadows = new Map();
// Cache contact and cast shadows separately. Offsets are fixed to screen light.
function castShadow(c, L, W, angle, bare = false, pen = null) {
  const co = Math.cos(angle),
    si = Math.sin(angle);
  for (const [offset, blur, alpha] of [
    [4.4, 3.3, 0.30],
    [1.15, 0.85, 0.46],
  ]) {
    const id = [L, W, blur, bare].join('/');
    let layer = shadows.get(id);
    if (!layer) {
      layer = document.createElement('canvas');
      layer.width = (L + 36) * 3;
      layer.height = (W + 36) * 3;
      const m = layer.getContext('2d');
      m.scale(3, 3);
      m.translate(L / 2 + 18, W / 2 + 18);
      m.shadowBlur = blur * 3;
      m.shadowOffsetX = 900;
      m.shadowColor = 'rgba(35,29,44,' + alpha + ')';
      m.translate(-300, 0);
      m.beginPath();
      m.roundRect(-L / 2, -W * 0.43, L, W * 0.86, W * 0.4);
      if (!bare) m.roundRect(L * 0.19, -W * 0.62, L * 0.27, W * 0.32, 1.5);
      m.fill();
      if(shadows.size>=48)shadows.delete(shadows.keys().next().value);
      shadows.set(id, layer);
    }
    shadows.delete(id);shadows.set(id,layer);
    const lamp = pen && game.state.surface.kind === 'night';
    const key=view.lighting==='classic'?[-.45,-.61]:(lightProfiles[game.state.surface.kind]?.key||[-.45,-.61]);
    // A raised pen loses contact before its softer cast shadow disappears.
    const height=view.lighting==='classic'?0:Math.min(1,Math.max(0,pen?.visualLift||0)/24);
    const distance=offset*(1+height*2);
    const dx = lamp ? (pen.x / view.DESK_W - 0.29) * distance * 2.5 : -key[0]*distance*1.4;
    const dy = lamp ? (pen.y / view.DESK_H - 0.22) * distance * 2.5 : -key[1]*distance*1.4;
    const opacity=c.globalAlpha;
    c.globalAlpha=opacity*(1-height*(blur<1?1:.48));
    c.drawImage(layer, -L / 2 - 18 + co * dx + si * dy, -W / 2 - 18 + co * dy - si * dx, L + 36, W + 36);
    c.globalAlpha=opacity;
  }
}

function drawBarrel(p, L, W) {
  const ratio = Math.min(6, Math.max(view.economy ? 2 : 3, Math.ceil(view.pixelRatio * view.scale)));
  const key = [p.spec.id,p.tier,p.player,L,ratio,p.colorPrimary,p.colorAccent].join('-');
  let layer = sprites.get(key);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = 160 * ratio;
    layer.height = 32 * ratio;
    const c = layer.getContext('2d');
    c.scale(ratio, ratio);
    c.translate(80, 16);
    finishBarrel({ ...p, cacheBase: true }, L, W, c);
    if (sprites.size >= 36) sprites.delete(sprites.keys().next().value);
    sprites.set(key, layer);
  }
  // Recently used sprites survive changes of quality and rematches.
  sprites.delete(key);sprites.set(key,layer);
  view.ctx.drawImage(layer, -80, -16, 160, 32);
  if (p.capless) coat(view.ctx, p, L, W);
}

export { castShadow, drawPen, finishBarrel, updateInk };
