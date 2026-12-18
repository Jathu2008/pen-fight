import { center, game, view } from '../runtime.js';
import { OPEN } from '../data/desks.js';
import { randomStream } from '../physics/terrain.js';
import { roundRect } from './scene.js';

// Cached procedural texture. Decorative marks are seeded separately from
// physics so a resize or a redraw never changes the playing conditions.
function drawDesk() {
  const s = game.state.surface,
    r = randomStream(s.seed ^ 0xa71f5c),
    kind = s.kind;
  const wood = ['classroom', 'oak', 'worn', 'exam', 'planks', 'walnut'].includes(kind);
  const line = (x, y, x2, y2, color, width = 1) => {
    view.ctx.beginPath();
    view.ctx.moveTo(x, y);
    view.ctx.lineTo(x2, y2);
    view.ctx.strokeStyle = color;
    view.ctx.lineWidth = width;
    view.ctx.stroke();
  };
  const oval = (x, y, rx, ry, ink) => {
    view.ctx.fillStyle = ink;
    view.ctx.beginPath();
    view.ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    view.ctx.fill();
  };
  view.ctx.save();
  view.ctx.shadowColor = '#2425384d';
  view.ctx.shadowBlur = 11 * view.deskRatio;
  view.ctx.shadowOffsetY = 5 * view.deskRatio;
  view.ctx.fillStyle = '#504955b8';
  roundRect(view.ctx, 2, 5, view.DESK_W, view.DESK_H, 16);
  view.ctx.fill();
  view.ctx.shadowBlur = view.ctx.shadowOffsetY = 0;
  view.ctx.shadowColor = 'transparent';
  roundRect(view.ctx, 0, 0, view.DESK_W, view.DESK_H, 16);
  view.ctx.clip();
  const bg = view.ctx.createLinearGradient(0, 0, 730, 630);
  bg.addColorStop(0, s.light);
  bg.addColorStop(1, s.base);
  view.ctx.fillStyle = bg;
  view.ctx.fillRect(0, 0, view.DESK_W, view.DESK_H);
  if (wood) {
    for (let i = 0; i < 54; i++) {
      const y = ((i + 0.4 * r()) * view.DESK_H) / 54,
        x = r() * view.DESK_W,
        sway = 8 + r() * 26;
      const swatch = view.ctx.createLinearGradient(0, y, view.DESK_W, y);
      swatch.addColorStop(0, '#72432600');
      swatch.addColorStop(0.1 + 0.8 * r(), i % 3 ? '#81532e1a' : '#fff9e75c');
      swatch.addColorStop(1, '#72432600');
      view.ctx.beginPath();
      view.ctx.moveTo(0, y);
      view.ctx.bezierCurveTo(x * 0.7, y + sway, x, y - sway, view.DESK_W, y + 5);
      view.ctx.lineWidth = i % 5 ? 1.15 : 4;
      view.ctx.strokeStyle = swatch;
      view.ctx.stroke();
    }
  }
  if (kind === 'mat') {
    for (let i = 0; i <= view.DESK_W; i += 22) {
      const color = i % 110 ? '#e1ffdf44' : '#e1ffdf88';
      line(i + 0.5, 0, i + 0.5, view.DESK_H, color, 1);
      line(0, i + 0.5, view.DESK_W, i + 0.5, color, 1);
    }
    for (let i = -view.DESK_H; i < view.DESK_W; i += 220)
      line(i, view.DESK_H, i + view.DESK_H, 0, '#e1ffdf26');
    view.ctx.font = '10px monospace';
    view.ctx.fillStyle = '#e9ffd598';
  }
  if (['glass', 'night', 'rain'].includes(kind)) {
    const sheen = view.ctx.createLinearGradient(0, 0, view.DESK_W, 340);
    for (const [t, c] of [
      [0, '#ccffff22'],
      [0.12, '#edffff44'],
      [0.13, '#ffffff08'],
      [0.22, '#dbffff44'],
      [0.23, '#ffffff00'],
      [0.72, '#c2fafa15'],
      [0.73, '#ffffff38'],
      [0.94, '#ffffff06'],
      [1, '#e3ffff11'],
    ])
      sheen.addColorStop(t, c);
    view.ctx.fillStyle = sheen;
    view.ctx.fillRect(0, 0, view.DESK_W, view.DESK_H);
    view.ctx.lineWidth = 5;
    view.ctx.strokeStyle = '#d8ffff66';
    roundRect(view.ctx, 6, 6, view.DESK_W - 12, view.DESK_H - 12, 12);
    view.ctx.stroke();
  }
  if (kind === 'lab' || kind === 'formica') {
    const glaze = view.ctx.createLinearGradient(0, 0, view.DESK_W * 0.7, view.DESK_H);
    glaze.addColorStop(0, '#fffdf340');
    glaze.addColorStop(0.58, '#ffffff00');
    glaze.addColorStop(1, '#7381ab18');
    view.ctx.fillStyle = glaze;
    view.ctx.fillRect(0, 0, view.DESK_W, view.DESK_H);
  }
  for (const f of s.features) {
    view.ctx.save();
    view.ctx.translate(f.x, f.y);
    view.ctx.rotate(f.angle);
    const w = f.rx,
      h = f.ry;
    if (f.style === 'cut') oval(0, 0, w, h, '#45200824');
    if (f.style === 'bead') {
      view.ctx.save();
      view.ctx.scale(w, h);
      const g = view.ctx.createRadialGradient(0.35, 0.45, 0.01, 0.1, 0.13, 1.2);
      for (const [t, c] of [
        [0, '#edffffcb'],
        [0.5, '#88c3dc6b'],
        [0.82, '#45729066'],
        [1, '#1e35497a'],
      ])
        g.addColorStop(t, c);
      oval(0.06, 0.13, 1, 1, '#26475d49');
      oval(0, 0, 1, 1, g);
      oval(-0.32, -0.41, 0.24, 0.13, '#ffffffd9');
      oval(0.82, -0.95, 0.18, 0.17, '#e6f7ffbd');
      view.ctx.restore();
    } else if (f.style === 'seam') {
      for (const [dy, ink, weight] of [
        [0, '#38180770', 6],
        [-1, '#261405c4', 2],
        [3, '#ffe6bb75', 1.5],
      ])
        line(-OPEN.w, dy, OPEN.w, dy, ink, weight);
    } else if (f.style === 'ring') {
      oval(0, 0, w, h, '#8238113b');
      for (let i = 0; i < 6; i++) {
        view.ctx.beginPath();
        view.ctx.arc(r(), r(), w * (0.84 + r() * 0.1), i * 1.1, i * 1.1 + 3);
        view.ctx.strokeStyle = '#70301775';
        view.ctx.lineWidth = 0.7 + 2 * r();
        view.ctx.stroke();
      }
      for (let i = 0; i < 9; i++) oval((r() - 0.5) * w * 1.8, r() * h, r() * 2, r() * 2, '#6e301642');
    } else if (f.style === 'knot' || f.style === 'chip') {
      oval(1, 2, w * 0.93, h * 0.86, '#5a301544');
      if (f.style === 'knot') {
        for (let i = 1; i <= 6; i++) {
          view.ctx.beginPath();
          view.ctx.ellipse(i * 0.5, 0, (w * i) / 7, (h * i) / 7, 0, 0, Math.PI * 2);
          view.ctx.strokeStyle = '#4c210c60';
          view.ctx.lineWidth = 1;
          view.ctx.stroke();
        }
        oval(-1, 0, w * 0.25, h * 0.39, '#3d2114bb');
      } else {
        for (let i = 0; i < 32; i++) {
          const y = (r() * 2 - 1) * h * 0.85,
            x = Math.sqrt(1 - (y * y) / (h * h)) * w;
          line(-x * r(), y, x * r(), y + r(), i % 3 ? '#ffdc9380' : '#53280e80', 0.75 + r() * 1.5);
        }
      }
      line(-w * 0.8, -h * 0.35, w * 0.4, -h * 0.5, '#ffebba9c', 1.3);
      line(-w * 0.3, h * 0.38, w, h * 0.3, '#48210dbb', 1.5);
    } else if (f.style === 'cut') {
      line(-w, 0, w, 0, '#140e0970', 1.7);
      line(-w, 1.35, w, 1.35, '#fff5da83', 1);
    } else {
      view.ctx.scale(w, h);
      const g = view.ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, '#fff6df85');
      g.addColorStop(1, '#fff6df00');
      oval(0, 0, 1, 1, g);
      for (let i = 0; i < 26; i++)
        line(-r() * 0.85, r() - 0.5, r() * 0.86, r() - 0.5, '#fffcf01a', 0.018);
    }
    view.ctx.restore();
  }
  if (kind === 'exam' || kind === 'worn') {
    view.ctx.save();
    view.ctx.translate(70, 66);
    view.ctx.rotate(-0.14);
    view.ctx.strokeStyle = '#2e395989';
    for (let i of [-12, 12]) {
      line(i, -31, i, 31, '#2e395989', 1.4);
      line(-36, i, 36, i, '#2e395989', 1.5);
    }
    for (const [x, y] of [
      [-24, -22],
      [0, 0],
      [25, 23],
    ]) {
      line(x - 6, y - 6, x + 6, y + 6, '#283555a0', 1.8);
      line(x + 7, y - 6, x - 7, y + 7, '#283555a0', 1.4);
    }
    for (const [x, y] of [
      [22, -22],
      [-24, 0],
    ]) {
      view.ctx.beginPath();
      view.ctx.ellipse(x, y, 6, 8, 0.2, 0, Math.PI * 2);
      view.ctx.stroke();
    }
    view.ctx.restore();
    view.ctx.save();
    view.ctx.translate(view.DESK_W - 142, view.DESK_H - 64);
    view.ctx.rotate(-0.08);
    view.ctx.fillStyle = '#253c6860';
    view.ctx.font = 'italic 15px serif';
    view.ctx.fillText(kind === 'exam' ? 'a² + b² = c²' : 'last period!', 0, 0);
    line(0, 5, 87, 2, '#253c6860');
    view.ctx.restore();
  }
  if (['worn', 'planks', 'exam', 'glass'].includes(kind)) {
    for (const x of [22, view.DESK_W - 22])
      for (const y of [22, view.DESK_H - 22]) {
        oval(x + 1, y + 1, 7, 7, '#0005');
        oval(x, y, 5, 5, '#fff9e692');
        line(x - 3, y + 2, x + 3, y - 2, '#211b19a8', 1.3);
      }
  }
  // Bake room lighting into the cached tabletop, separate from moving shadows.
  view.ctx.save();
  const fillLight = (g) => {
    view.ctx.fillStyle = g;
    view.ctx.fillRect(0, 0, view.DESK_W, view.DESK_H);
  };
  if (kind === 'night' || kind === 'oak' || kind === 'walnut') {
    const lamp = kind === 'night';
    const g = view.ctx.createRadialGradient(
      view.DESK_W * 0.29,
      view.DESK_H * 0.22,
      0,
      view.DESK_W * 0.29,
      view.DESK_H * 0.22,
      view.DESK_W * 0.85,
    );
    g.addColorStop(0, lamp ? '#fff0beef' : '#ffe9b363');
    g.addColorStop(0.38, lamp ? '#ffd79157' : '#ffda9522');
    g.addColorStop(0.7, lamp ? '#1f254442' : '#63361d0a');
    g.addColorStop(1, lamp ? '#0f122f9c' : '#431e193e');
    fillLight(g);
  }
  if (kind === 'rain' || kind === 'classroom' || kind === 'lab') {
    const rain = kind === 'rain',
      lab = kind === 'lab';
    const g = view.ctx.createLinearGradient(0, 0, view.DESK_W * 0.83, view.DESK_H);
    g.addColorStop(0, rain ? '#d7eaff99' : lab ? '#ccf0ff9c' : '#fff3cba0');
    g.addColorStop(1, '#ffffff00');
    view.ctx.transform(1, -0.12, -0.36, 1, 0, 0);
    view.ctx.fillStyle = g;
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) view.ctx.fillRect(38 + i * 202, 30 + j * 226, lab ? 27 : 189, 210);
    if (rain)
      for (let i = 0; i < 90; i++) {
        const x = r() * view.DESK_W,
          y = r() * view.DESK_H;
        line(x, y, x, y + 8 + r() * 28, '#f1faff36', 0.7 + r());
      }
  }
  view.ctx.restore();

  // Vignette and edge bevel.
  const light = view.ctx.createRadialGradient(
    center.x - 40,
    center.y - 30,
    80,
    center.x,
    center.y,
    view.DESK_W * 0.62,
  );
  light.addColorStop(0, '#fffcdf06');
  light.addColorStop(0.8, '#241c0f0c');
  light.addColorStop(1, '#352b461a');
  view.ctx.fillStyle = light;
  view.ctx.fillRect(0, 0, view.DESK_W, view.DESK_H);
  view.ctx.lineWidth = 5;
  view.ctx.strokeStyle = '#46384833';
  roundRect(view.ctx, 1, 1, view.DESK_W - 2, view.DESK_H - 2, 15);
  view.ctx.stroke();
  view.ctx.lineWidth = 1.6;
  view.ctx.strokeStyle = '#ffffff56';
  roundRect(view.ctx, 4, 4, view.DESK_W - 8, view.DESK_H - 8, 13);
  view.ctx.stroke();
  view.ctx.restore();
}
function prepareDesk() {
  const first = game.state.round === 1;
  if (!view.cache || first !== view.cacheRound) {
    const layer = document.createElement('canvas');
    layer.width = (view.DESK_W + 20) * view.deskRatio;
    layer.height = (view.DESK_H + 20) * view.deskRatio;
    const old = view.ctx;
    view.ctx = layer.getContext('2d');
    view.ctx.scale(view.deskRatio, view.deskRatio);
    view.ctx.translate(4, 4);
    drawDesk();
    view.ctx = old;
    view.cache = layer;
    view.cacheRound = first;
  }
}
function paintDesk() {
  prepareDesk();
  view.ctx.drawImage(view.cache, -4, -4, view.DESK_W + 20, view.DESK_H + 20);
}

export { paintDesk, prepareDesk };
