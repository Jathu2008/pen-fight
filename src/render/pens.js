import { game, view } from '../runtime.js';
import { bodyOffset, moving, sizeOf } from '../physics/body.js';
import { clamp, inside } from '../physics/geometry.js';
import { roundRect } from './scene.js';
import { selectable } from '../ui/input.js';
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
  const h = L / 2,
    r = W / 2,
    heavy = p.spec.id === 'heavy',
    fast = p.spec.id === 'speed';
  const team = [p.colorDark, p.colorAccent, p.colorPrimary, p.colorDark, p.colorPrimary];
  const clear = ['#374354a8', '#ffffffec', '#e6efff55', '#c7d5e255', '#ffffffc9', '#293549bb'];
  const smoke = ['#11151f', '#58616c', '#343942', '#191b24', '#090c16', '#424651'];
  const steel = ['#373e47', '#ffffff', '#a0abb9', '#424858', '#e8ebef'];
  function bar(x, end, w, colors, curve = 1, y = 0) {
    const g = c.createLinearGradient(0, y - w / 2, 0, y + w / 2);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(x, y - w / 2, end - x, w, Math.min(curve, w / 2, (end - x) / 2));
    c.fill();
  }
  function cone(x, tip, w, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, -w / 2);
    c.lineTo(tip, -0.55);
    c.lineTo(tip, 0.55);
    c.lineTo(x, w / 2);
    c.closePath();
    c.fill();
  }
  function clip(x, end, paint) {
    c.beginPath();
    c.moveTo(x, -r + 1);
    c.bezierCurveTo(x, -r - 4, end - 3, -r - 1, end, -r - 2.5);
    c.lineCap = 'round';
    c.strokeStyle = paint;
    c.lineWidth = 2.5;
    c.stroke();
    c.strokeStyle = '#ffffff88';
    c.lineWidth = 0.55;
    c.stroke();
  }
  const { id, cap, rear, ink, shade } = p.spec;
  const black = ['#090c11', '#545765', '#23252c', '#090a10', '#31343a'];
  const blue = ['#071b40', '#2772a1', '#0d4071', '#061a39', '#163966'];
  const cyan = ['#004065', '#46c5ff', '#0382c4', '#004e87', '#0c9dda'];
  const ivory = ['#959da6', '#ffffff', '#f6f6f4', '#d8dae0', '#9297a0'];
  const wood = ['#4c190d', '#c17748', '#a44a24', '#772c11', '#4d1b11'];
  const copper = '#ffdfb1';
  function print(text, x, color, size = 4) {
    c.fillStyle = color;
    c.textAlign = 'center';
    c.font = 'bold ' + size + 'px sans-serif';
    c.fillText(text, x, size * 0.33);
  }
  function band(x, w, palette = steel) {
    bar(x, x + w, W * 0.96, palette, 0.25);
  }
  function stroke(points, color, w) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineJoin = 'round';
    c.stroke();
  }
  c.save();
  if (id === 'jotter' || id === 'mesh') {
    const j = id === 'jotter',
      start = -h + (p.capless ? 0 : rear);
    if (!p.capless) bar(-h, start + 1, W * 0.58, j ? steel : black, 1);
    bar(start, h - 9, W * 0.91, j ? blue : black, 4);
    bar(start, -h + L * 0.4, W, j ? steel : black, 1.5);
    cone(h - 13, h, W * 0.91, j ? '#103459' : '#101115');
    cone(h - 10, h, W * 0.32, j ? '#41709b' : '#30333b');
    if (j) {
      band(start + 2, 1.6);
      band(-h + L * 0.4, 1);
      stroke(
        [
          [start + 4, -r],
          [start + 4, -r - 2],
          [start + 36, -r - 2],
        ],
        '#40434c',
        2.3,
      );
      stroke(
        [
          [start + 4, -r - 2],
          [start + 36, -r - 2],
        ],
        '#fafaff',
        1.1,
      );
      for (let i = 0; i < 4; i++)
        stroke(
          [
            [start + 5 + i * 2, -r - 3],
            [start + 7 + i * 2, -r - 1],
          ],
          '#313746',
          0.65,
        );
      stroke(
        [
          [start + 32, -r - 3.5],
          [start + 38, -r - 2],
          [start + 32, -r - 0.5],
        ],
        '#545761',
        1.2,
      );
    } else {
      for (let y = -3; y <= 3; y += 1.5) {
        const wave = [];
        for (let i = 0; i < L - 26; i++) wave.push([start + 3 + i, y + (i % 2 ? 0.48 : -0.48)]);
        stroke(wave, '#ffffff49', 0.38);
      }
      clip(start + 10, start + 46, '#111318');
      band(-h + L * 0.4, 0.7, black);
    }
  } else if (cap && !fast && id !== 'normal') {
    const nose = h - (p.capless ? 0 : p.spec.loss),
      left = h - cap;
    const body = ink
      ? [shade, ink, '#ffffffcc', ink, shade]
      : id === 'akuru'
        ? wood
        : id === 'reynolds'
          ? ivory
          : black;
    const w = W * 0.83;
    bar(-h, nose - 6, w, body, 2);
    bar(-h, -h + 4, w, id === 'reynolds' ? cyan : body, 1.8);
    if (ink) {
      bar(-h + 3, nose - 7, w, clear);
      bar(-h + 4, nose - 9, w * 0.54, [shade, ink, shade]);
      bar(nose - 43, nose - 39, w, black);
      bar(nose - 35, nose - 7, w, body);
    } else if (id === 'akuru') {
      for (const x of [-h + 10, -h + 22, -h + 59, -h + 76]) {
        for (let n = 0; n < 3; n++)
          stroke(
            [
              [x + n * 3, -4],
              [x + 1.5 + n * 3, 0],
              [x + n * 3, 4],
            ],
            copper,
            0.44,
          );
        for (const u of [x - 1, x + 8])
          stroke(
            [
              [u, -4],
              [u, 4],
            ],
            copper,
            0.5,
          );
      }
      print(p.spec.name.toUpperCase(), -h + 45, copper, 4.2);
    } else if (id === 'safari') {
      bar(-h + 3, -h + 65, 5, ['#484952', '#25252c', '#464650']);
      bar(-h + 34, -h + 55, 4, ['#050811', '#182439', '#090d19'], 2);
      bar(-h + 67, -h + 69, w, black);
    } else if (id === 'reynolds') {
      print(p.spec.name.toUpperCase(), -h + 50, '#52647f', 3.6);
    } else if (id === 'glyde') {
      bar(-h, -h + 8, 3, blue);
      bar(-h + 14, -h + 19, 2.3, blue);
      print(p.spec.name.toUpperCase(), -h + 67, '#ececf5', 5);
    } else {
      band(-h + 9, 1.5);
      band(-h + 76, 2);
      print(p.spec.name.toUpperCase(), -h + 43, '#f7f5ed', 5.2);
    }
    if (p.capless) {
      cone(nose - 9, nose, w, id === 'reynolds' ? '#037db9' : id === 'safari' ? '#26272c' : '#a9b0ba');
      stroke(
        [
          [nose - 6, 0],
          [nose, 0],
        ],
        '#27272e',
        0.7,
      );
    } else {
      const shell = id === 'reynolds' ? cyan : ink ? clear : body;
      bar(left, h, W, shell, 2.3);
      if (ink) {
        bar(left + 1, h - 2, W * 0.69, body, 2);
        print(p.spec.name.toUpperCase(), left + cap * 0.5, shade === '#b3b5ac' ? '#444741' : '#fff', 4.3);
      }
      if (id === 'safari') {
        c.beginPath();
        c.roundRect(left + 6, -r - 2.6, cap - 10, 5.6, 2.8);
        c.strokeStyle = '#080910';
        c.lineWidth = 1.8;
        c.stroke();
        c.strokeStyle = '#9295a0';
        c.lineWidth = 0.5;
        c.stroke();
      } else if (id === 'akuru') {
        band(h - 3, 2);
        band(left + 2, 1);
        c.fillStyle = copper;
        c.beginPath();
        c.ellipse(left + 10, 0, 3.6, 2.5, 0, 0, Math.PI * 2);
        c.fill();
        c.fillRect(left + 6, -1, 2.5, 5);
        c.fillRect(left + 11, 0, 1, 4);
        c.fillRect(left + 8, 0, 1, 4);
        stroke(
          [
            [left + 6, 0],
            [left + 5, 3],
            [left + 4, 2],
          ],
          copper,
          0.7,
        );
        clip(h - 2, left + 7, '#606267');
      } else {
        if (id === 'glyde') {
          band(h - 2, 2, blue);
          bar(left + 2, h - 7, 3.3, blue);
        }
        if (id === 'ten') {
          band(left, 2);
          band(h - 2, 1.5);
        }
        clip(
          h - 4,
          left + 2,
          id === 'reynolds' ? '#047fbe' : ink ? ink : id === 'glyde' ? '#15419a' : '#121521',
        );
      }
    }
  } else if (heavy) {
    if (!p.capless) bar(-h, -h + 14, W * 0.62, ['#b0c6d6', '#fafcff', '#c2d6df', '#8295aa'], 2);
    const rear = -h + (p.capless ? 0 : 12);
    bar(rear, h - 10, W * 0.93, smoke, 4);
    bar(rear + 6, rear + 10, W * 0.98, team);
    bar(rear + 30, rear + 31, W * 0.95, steel);
    bar(rear + 32, rear + 33, W * 0.95, smoke);
    if (!p.capless) clip(rear + 5, rear + 43, '#151720');
    bar(h - 46, h - 10, W, ['#151a24', '#344151', '#242f3b', '#111723'], 3);
    c.fillStyle = '#0002';
    for (let i = 0; i < 12; i++) c.fillRect(h - 43 + i * 2.6, -r + 0.5, 0.6, W - 1);
    bar(h - 13, h - 11, W * 0.93, team);
    cone(h - 11, h, W * 0.86, '#161d2b');
    cone(h - 11, h - 1, W * 0.42, '#434d5a');
  } else {
    const nose = h - (p.capless ? 0 : 12);
    bar(-h, nose - 8, W * 0.79, clear, 2);
    bar(-h + 5, nose - 4, 2.4, ['#585c68', '#101422', '#080c13']);
    bar(-h + 1, nose - 11, W * 0.72, ['#ffffff80', '#e8effa18', '#b3c9db44', '#ffffff67']);
    bar(-h, -h + (fast ? 19 : 9), W * 0.9, team, 1.6);
    bar(nose - 22, nose - 6, W * 0.66, steel);
    bar(nose - 10, nose - 4, W * 0.49, team);
    cone(nose - 5, nose, W * 0.45, '#b0b7bf');
    if (fast) {
      bar(-h + 23, -h + 45, W * 0.8, ['#b4c0c5', '#fffcf0', '#eae8df', '#adb8c9']);
      c.fillStyle = p.colorDark;
      c.font = '700 3.2px system-ui';
      c.textAlign = 'center';
      c.fillText('JETSTREAM', -h + 33, 1.45);
      c.fillStyle = '#ef562c';
      c.fillRect(-h + 43, -r * 0.78, 1.4, W * 0.78);
    }
    if (!p.capless) {
      const left = h - cap;
      bar(left, h, W, fast ? team : clear, 2.6);
      bar(left, left + 2, W, fast ? team : steel);
      clip(h - 4, left - 8, fast ? p.colorDark : '#b6c5d1');
    }
  }
  c.restore();
  if (!p.cacheBase) coat(c, p, L, W);
}

function drawPen(pen) {
  const L = pen.spec.length - (pen.capless ? pen.spec.loss : 0);
  const W = pen.spec.width;
  const baseScale = sizeOf(pen);
  const u = pen.eliminated ? pen.fallProgress : 0,
    t = u * 32;
  const alpha = 1 - u ** 3 * (4 - 3 * u);
  if (pen.eliminated && pen.fallProgress >= 1) return;

  const activeControlId = game.state.controlledPlayer || game.state.turn;

  if (pen.invisibleTurns) return;
  view.ctx.save();
  view.ctx.globalAlpha *= alpha;
  const drop = 0.5 * (9810 / 3600) * t * t * 0.29;
  const fall = pen.fall;
  const spin = (fall?.spin || 0) * t;
  view.ctx.translate(
    pen.x + (fall?.vx || 0) * t + (view.vertical ? drop : 0),
    pen.y + (fall?.vy || 0) * t + (view.vertical ? 0 : drop),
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
      c.rotate(pen.angle - pen.omega * i * 0.62);
      c.globalAlpha *= 0.052 * (4 - i);
      c.fillStyle = pen.colorAccent;
      roundRect(c, -L / 2, -W / 2, L, W, W / 2);
      c.fill();
      c.restore();
    }
  }
  view.ctx.rotate(pen.angle + spin);
  view.ctx.scale(baseScale / (1 + drop / 270), baseScale / (1 + drop / 270));
  view.ctx.translate(bodyOffset(pen), 0);

  const state = game.state,
    mine = ['aim', 'ai_thinking', 'ai_lineup'].includes(state.phase) && activeControlId === pen.player;
  const picked = state.phase === 'select_target' && state.picks.includes(pen);
  const target = state.phase === 'select_target' && selectable(pen);
  const movingAlly = state.phase === 'collab_move' && !state.collabMovedIds.includes(pen.player);
  if (!pen.eliminated && (mine || picked || target || movingAlly)) {
    const c = view.ctx;
    const color = picked
      ? '#67f4b4'
      : target
        ? '#ffa990'
        : movingAlly
          ? '#9ee7ff'
          : state.controlledPlayer
            ? '#d9afff'
            : pen.colorAccent;
    c.save();
    c.fillStyle = color + '52';
    roundRect(c, -L / 2 - 7, -W / 2 - 6, L + 14, W + 12, W / 2 + 6);
    c.fill();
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

  if (!pen.eliminated || u < 0.38) {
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
  // Keep the removable end on the same physics axis for every model.
  if (pen.spec.rear) view.ctx.rotate(Math.PI);
  drawBarrel(pen, L, W);
  finishLight(pen, L, W);
  // Player ID tag
  view.ctx.rotate(-pen.angle - (view.vertical ? Math.PI / 2 : 0));
  if (!pen.eliminated) labels.push(pen);
  view.ctx.restore();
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
  const clear = ['normal', 'speed', 'heavy', 'white', 'gold', 'silver'].includes(id);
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
  view.ctx.fillRect(-h + 4, y, L - 8, metal ? 1.15 : 0.66);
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
    [4.1, 3.7, 0.27],
    [1.05, 0.95, 0.38],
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
      shadows.set(id, layer);
    }
    const lamp = pen && game.state.surface.kind === 'night';
    const dx = lamp ? (pen.x / view.DESK_W - 0.29) * offset * 2.5 : 0.62 * offset;
    const dy = lamp ? (pen.y / view.DESK_H - 0.22) * offset * 2.5 : offset;
    c.drawImage(layer, -L / 2 - 18 + co * dx + si * dy, -W / 2 - 18 + co * dy - si * dx, L + 36, W + 36);
  }
}

function drawBarrel(p, L, W) {
  const key = p.spec.id + '-' + p.player + '-' + L;
  let layer = sprites.get(key);
  if (!layer || layer.width / 160 < Math.min(6, view.pixelRatio * view.scale)) {
    layer = document.createElement('canvas');
    const ratio = Math.min(6, Math.max(view.economy ? 3 : 4, Math.ceil(view.pixelRatio * view.scale)));
    layer.width = 160 * ratio;
    layer.height = 32 * ratio;
    const c = layer.getContext('2d');
    c.scale(ratio, ratio);
    c.translate(80, 16);
    finishBarrel({ ...p, cacheBase: true }, L, W, c);
    if (sprites.size >= 32) sprites.delete(sprites.keys().next().value);
    sprites.set(key, layer);
  }
  view.ctx.drawImage(layer, -80, -16, 160, 32);
  if (p.capless) coat(view.ctx, p, L, W);
}

export { castShadow, drawPen, finishBarrel, updateInk };
