// Screen-space cut-ins. All geometry is decorative and comes only from the cast key and elapsed time.
import { POWER_META } from '../data/powers.js';
import { symbol } from '../ui/icons.js';
const tau = Math.PI * 2;
// Shadow, luminous edge, silhouette, orbit count, tilt.
export const art = {
  freezer: ['#123269', '#73edff', 'ice', 6, -0.21],
  thunder: ['#352377', '#ffdc56', 'bolt', 5, 0.34],
  thunderburst: ['#361254', '#bc9bff', 'bolt', 11, -0.2],
  melter: ['#741629', '#ff9a38', 'flame', 9, 0.14],
  shield: ['#132363', '#67c9ff', 'hex', 6, -0.12],
  timeturner: ['#563418', '#ffe588', 'clock', 12, 0.27],
  invisible: ['#184565', '#94fdf8', 'mist', 7, -0.36],
  sleeper: ['#2d1757', '#d2aaff', 'moon', 5, 0.19],
  telesoul: ['#2f165e', '#fc90ff', 'spiral', 3, -0.5],
  ringstealer: ['#663512', '#ffd775', 'rings', 7, 0.26],
  headstealer: ['#641631', '#ff8a89', 'slash', 4, -0.5],
  collaboration: ['#115462', '#79ffc4', 'hex', 3, 0.37],
  switcheroo: ['#044955', '#73ffe2', 'arrows', 2, -0.46],
  silencer: ['#512344', '#ff94ac', 'wave', 18, 0.08],
  polarity: ['#241751', '#ff6689', 'arrows', 6, 0.27],
  anchor: ['#102e53', '#87ceff', 'chain', 4, -0.28],
  hypnosis: ['#391259', '#f598ff', 'spiral', 6, 0.09],
  blackhole: ['#1b0d3b', '#ffae56', 'void', 5, -0.3],
  quickclaw: ['#631b22', '#ffe584', 'slash', 3, -0.68],
  borrowed: ['#133345', '#ffae78', 'clock', 8, -0.38],
  roulette: ['#57123a', '#ffdf8a', 'wheel', 12, 0.22],
};
const white = '#fff7e6';
function path(c, points, fill, stroke, width = 1) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
function disc(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
export function crest(c, type, n, t, col, budget) {
  const p = tau * t,
    counter = type === 'clock' ? -1 : 1;
  for (let i = 0; i < n; i++) {
    c.save();
    const a = (tau * i) / n;
    c.rotate(a + counter * p * 0.16);
    const b = i % 2 ? white : col;
    switch (type) {
      case 'ice':
        path(c, [33, 0, 75, -14, 131, 0, 75, 14], col + '95');
        path(c, [34, 0, 75, -14, 131, 0, 74, -4], white);
        path(c, [42, 0, 80, 7, 131, 0, 82, 16], col);
        break;
      case 'bolt': {
        const length = 160 + 56 * Math.sin(i * 28 + p * 2);
        const jag = [33, 0, 86, -17, 77, 6, 119, -12, 112, 2, length, -15];
        path(c, jag, null, col + '65', 12);
        path(c, jag, null, col, 5);
        path(c, jag, null, white, 1.8);
        break;
      }
      case 'void':
      case 'spiral':
      case 'flame':
      case 'mist': {
        const curve = [];
        for (let j = 0; j <= 24; j++) {
          const u = j / 24,
            r = 42 + u * (type === 'void' ? 190 : 97),
            k =
              type === 'spiral'
                ? u * 4.4 - p * 1.5
                : type === 'void'
                  ? u * 2.2 - p
                  : type === 'flame'
                    ? u * 0.65 + 0.13 * Math.sin(p * 2 + u * 6)
                    : u * 1.2;
          curve.push(r * Math.cos(k), r * Math.sin(k));
        }
        path(c, curve, col + '39', b + 'bb', type === 'mist' ? 9 : 2);
        break;
      }
      case 'chain':
        for (let j = 0; j < 7; j++) {
          c.strokeStyle = j % 2 ? col : white;
          c.lineWidth = 3;
          c.beginPath();
          c.ellipse(57 + j * 16, 0, 11, j % 2 ? 3 : 7, 0, 0, tau);
          c.stroke();
        }
        break;
      case 'hex':
        path(c, [52, -17, 83, -35, 114, -17, 114, 17, 83, 35, 52, 17, 52, -17], col + '35', b, 2);
        break;
      case 'clock':
      case 'wheel':
        path(c, [70, -2, 96, -3, 107, 0, 96, 3, 70, 2], b);
        if (type === 'wheel') {
          disc(c, 119, 0, 10, i % 2 ? '#e83056' : '#101327');
          disc(c, 119, 0, 4, b);
        } else if (!i || i === 3) {
          c.rotate(!i ? -p * 2 : -p * 0.3);
          path(c, [0, 0, 118, 0], null, b, 3);
        }
        break;
      case 'moon':
        disc(c, 86, 0, 19, col);
        disc(c, 92, -5, 17, '#321b59');
        break;
      case 'rings':
        c.strokeStyle = b;
        c.lineWidth = 4;
        c.beginPath();
        c.ellipse(88, 0, 27, 12, p + i, 0, tau);
        c.stroke();
        break;
      case 'wave':
        c.fillStyle = b;
        c.fillRect(63, -3, 26 + 24 * Math.sin(p * 2 + i), 6);
        break;
      case 'arrows':
        path(c, [53, -7, 108, -7, 98, -20, 145, 0, 98, 20, 108, 7, 53, 7], i % 2 ? '#69cdff' : b);
        break;
      case 'slash':
        c.rotate(-a - p * 0.16);
        c.translate((i - n / 2) * 26, 10);
        path(c, [-18, 162, -8, -26, 17, -178, 4, 0], col);
        path(c, [-15, 140, -4, -18, 14, -149], white);
        break;
    }
    c.restore();
  }
}
// Perspective projected ribbons. Split at the horizon so they pass behind and in front of the core.
function orbit(c, front, t, col, angle, squash, r, reverse, budget) {
  c.save();
  c.rotate(angle);
  const steps = budget ? 28 : 55;
  for (let j = 0; j < 2; j++) {
    const outer = [],
      inner = [];
    for (let i = 0; i <= steps; i++) {
      const a = (front ? 0 : Math.PI) + (Math.PI * i) / steps,
        z = Math.sin(a),
        k = 1 / (1 - 0.24 * z),
        x = Math.cos(a) * k,
        y = z * squash * k,
        width = (j ? 1 : 5) * (1.1 + Math.sin(3 * a + reverse * t * tau * 2)) * k;
      outer.push(x * r, y * r);
      inner.unshift(x * (r - width), y * (r - width));
    }
    path(c, outer.concat(inner), j ? white : col + (front ? 'cf' : '77'));
  }
  for (let i = 0; i < (budget ? 7 : 18); i++) {
    const a = tau * (i / (budget ? 7 : 18) + t * reverse * 0.71),
      z = Math.sin(a),
      k = 1 / (1 - 0.24 * z);
    if (z > 0 === front)
      disc(c, Math.cos(a) * r * k, z * r * squash * k, ((i % 3) + 1) * k, i % 3 ? white : col);
  }
  c.restore();
}
export function ultimate(c, key, t, w, h, budget = false) {
  if (!(t > 0 && t < 1) || !art[key]) return;
  const [ink, col, shape, n, tilt] = art[key],
    m = Math.min(w, h),
    scale = m / 320;
  const ramp = Math.min(1, t * 5),
    out = Math.max(0, (t - 0.66) / 0.34),
    zoom = 1 - (1 - ramp) ** 3;
  const alpha = Math.min(1, 10 * t, (1 - t) * 3.7);
  c.save();
  c.globalAlpha *= alpha;
  c.translate(w * 0.5, h * 0.43);
  const bg = c.createRadialGradient(0, 0, 0, 0, 0, m * 0.73);
  bg.addColorStop(0, col + 'db');
  bg.addColorStop(0.42, ink + 'cb');
  bg.addColorStop(1, '#060918bc');
  c.fillStyle = bg;
  c.fillRect(-w / 2, -h * 0.43, w, h);
  const count = budget ? 36 : 92,
    R = Math.hypot(w, h);
  for (let i = 0; i < count; i++) {
    const f = (i * 0.618 + t * (shape === 'void' ? -1.05 : 1.05) + 2) % 1;
    const r = m * (0.16 + 0.86 * f * f);
    c.save();
    c.rotate(i * 2.399 + tilt + t * 0.09);
    path(c, [r, 0, R, -(1 + (i % 8)) * scale * 4, R, 4 * scale], i % 5 ? col + '4d' : '#ffffff99');
    c.restore();
  }
  c.save();
  c.scale(scale, scale);
  c.rotate(tilt);
  const stretch = 0.29 + 0.71 * zoom + 0.19 * out * out + 0.045 * Math.sin(t * 10);
  c.scale(stretch, stretch);
  crest(c, shape, n, t, col, budget);
  const ring = (front) => {
    orbit(c, front, t, col, 0.06, 0.38, 142, 1, budget);
    orbit(
      c,
      front,
      t,
      shape === 'void' ? '#ba92ff' : white,
      shape === 'void' ? -0.08 : -0.71,
      0.47,
      100,
      -1,
      budget,
    );
  };
  ring(false);
  const glow = c.createRadialGradient(0, 0, 40, 0, 0, 79);
  glow.addColorStop(0, white);
  glow.addColorStop(0.25, col);
  glow.addColorStop(1, col + '00');
  disc(c, 0, 0, 79, glow);
  const gem = c.createRadialGradient(-20, -27, 0, 0, 0, 49);
  gem.addColorStop(0, col);
  gem.addColorStop(0.65, ink);
  gem.addColorStop(0.95, '#090c20');
  gem.addColorStop(1, white);
  disc(c, 0, 0, 49, shape === 'void' ? '#040313' : gem);
  c.save();
  c.rotate(-tilt);
  if (shape !== 'void') {
    c.scale(shape === 'wheel' ? 0.17 + 0.83 * Math.abs(Math.cos(t * tau * 2)) : 1, 1);
    symbol(key, 0, 0, 73, c);
  }
  c.restore();
  ring(true);
  c.restore();
  // Split ink swash with a perspective title and two opposing sweeps.
  c.translate(w * ((1 - zoom) * 0.8 - out ** 3), m * 0.29);
  c.rotate(-0.055);
  const size = Math.min(w * 0.082, m * 0.113);
  c.font = 'italic 1000 ' + size + 'px system-ui,sans-serif';
  const name = POWER_META[key].name.toUpperCase(),
    span = Math.min(w * 0.43, c.measureText(name).width * 0.5 + size * 0.55);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.scale(1, size);
  path(c, [-span * 1.3, 0.73, -span * 0.8, -0.67, span * 1.24, -0.88, span * 0.66, 0.7], col);
  path(
    c,
    [-span * 1.34, 0.48, -span * 0.91, -0.82, span * 1.27, -0.6, span * 0.85, 0.6, -span, 0.83],
    '#0a1025',
  );
  path(c, [-span * 1.5, 0.89, span, 0.64, -span, 0.76], white);
  c.scale(1, 1 / size);
  c.fillStyle = col;
  c.fillText(name, 0, size * 0.05, w * 0.8);
  c.fillStyle = white;
  c.fillText(name, 0, -size * 0.035, w * 0.8);
  c.restore();
}
