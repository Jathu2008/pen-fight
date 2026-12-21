// Independent of physics. All motion is sampled from elapsed presentation time.
import { POWER_META } from '../data/powers.js';
import { art } from './ultimate.js';

const tau = 2 * Math.PI,
  ink = '#090b1b',
  ivory = '#fffceb';
const unit = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => 1 - (1 - unit(v)) ** 3;
const paths = new Map();
function outline(d) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  return paths.get(d);
}
function paint(c, d, color) {
  c.fillStyle = color;
  c.fill(outline(d));
}
function tri(c, x, y, a, b, u, v, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.lineTo(u, v);
  c.fill();
}
function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function glint(c, x, y, r, col) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  paint(c, 'M-1 0L-.1 -.065L0 -.8L.1 -.065L1 0L.1 .065L0 .8L-.1 .065Z', col);
  c.restore();
}
// Within the iris each family has its own pupil, radial markings and rotation.
function iris(c, key, t, lean) {
  const [shadow, accent, type, n] = art[key];
  const rotation = (key === 'timeturner' ? -1 : 1) * t * tau;
  c.save();
  c.translate(9 - 22 * ease(t * 3), 9 - 8 * ease(t * 4));
  const radius = 1 + 0.17 * ease(t * 4) - 0.14 * ease((t - 0.65) * 3);
  c.scale(radius, radius);
  dot(c, 0, 0, 54, ink);
  const g = c.createLinearGradient(0, -43, 0, 46);
  g.addColorStop(0, ink);
  g.addColorStop(0.38, shadow);
  g.addColorStop(0.85, accent);
  g.addColorStop(1, ivory);
  dot(c, 0, 0, 49, g);
  c.save();
  c.rotate(rotation * 0.25);
  for (let i = 0; i < 36; i++) {
    c.rotate(tau / 36);
    if (lean && i % 2) continue;
    tri(c, -1, -46, 1, -46, 2, -(i % 3 === 0 ? 28 : 39), i % 3 ? '#ffffff60' : accent);
  }
  c.restore();
  c.save();
  c.rotate(rotation * 0.18);
  for (let i = 0; i < n; i++) {
    c.rotate(tau / n);
    if (type === 'ice')
      paint(c, 'M0 -41L4 -32L1 -20L0 -14L-3 -30ZM-1 -28L-9 -35L-1 -24M1 -28L9 -35L1 -24', ivory);
    else if (type === 'spiral' || type === 'void' || type === 'mist')
      paint(c, 'M0 -37Q-30 -23 0 0Q-18 -20 0 -37', accent);
    else if (type === 'bolt' || type === 'slash' || type === 'flame')
      paint(c, 'M1 -42L-8 -25L0 -28L-6 -13L8 -33L0 -30Z', ivory);
    else if (type === 'clock' || type === 'wheel') {
      c.fillStyle = ivory;
      c.fillRect(-1.4, -43, 2.8, 10);
    } else paint(c, 'M0 -42L6 -31L0 -18L-6 -31Z', accent);
  }
  c.restore();
  dot(c, 0, 0, 19, accent);
  dot(c, 0, 0, 16, ink);
  if (type === 'clock') {
    c.save();
    c.rotate(rotation * 2);
    c.fillStyle = ivory;
    c.fillRect(-1.6, -38, 3.2, 43);
    c.rotate(-rotation * 1.85 + 1.8);
    c.fillRect(-2, -25, 4, 30);
    c.restore();
    dot(c, 0, 0, 4, ivory);
  } else if (type === 'void' || type === 'moon') {
    dot(c, 0, 0, 12, ivory);
    dot(c, 4, -4, 13, ink);
  } else {
    glint(c, 0, 0, 13 + 6 * Math.sin(t * 3), ivory);
  }
  dot(c, -23, -18, 8, ivory);
  dot(c, -34, -13, 3, ivory);
  dot(c, 24, 27, 4, ivory);
  c.restore();
}
const whiteOfEye = 'M-149 -39Q-48 -31 83 -3L135 9Q90 58 12 57Q-67 57 -112 -3Z';
function gaze(c, key, t, lean) {
  const [shadow, col] = art[key];
  c.save();
  c.translate(38 * (1 - ease(t * 3)) - 24 * t, 0);
  // Angular cheek shadows, brow and hatch marks.
  paint(c, 'M-400 -216L207 -155L266 210L-355 212Z', '#f8bb93');
  paint(c, 'M-310 -195H302L218 -14L160 11L199 50L125 16L-118 -9L-226 93Z', '#ac5060');
  paint(c, 'M-237 158L-92 22Q31 113 142 18L191 30L109 49L34 119L-107 196Z', '#ffe0ad');
  paint(c, 'M-197 -112Q-52 -93 94 -26L142 -12L108 -10Q0 -51 -197 -112Z', ink);
  paint(c, 'M98 -38L157 -7L139 -6Z M99 -20L159 4L136 1Z M-75 52Q15 94 84 50Q28 92 -75 52Z', '#76283b');
  for (let i = 0; i < 17; i++)
    tri(c, 73 + i * 4, 43 - i * 2, 75 + i * 4, 43 - i * 2, 64 + i * 4, 64 - i * 2, '#702940aa');
  // Opening the upper lid reveals the animated iris.
  c.save();
  c.scale(1, 0.09 + 0.91 * ease(t * 3.4));
  c.clip(outline(whiteOfEye));
  c.fillStyle = '#fff8e6';
  c.fillRect(-180, -60, 330, 140);
  paint(c, 'M-170 -65H156V28Q28 -4 -155 -10Z', '#a293b0');
  iris(c, key, t, lean);
  c.restore();
  paint(c, 'M-201 -70Q-93 -46 -66 -44Q58 -28 153 12Q76 -4 -38 -20L-126 -31L-101 2L-165 -45L-140 -41Z', ink);
  paint(c, 'M-86 13Q-30 84 82 45Q-6 87 -86 13ZM79 46L136 8L108 37Z', ink);
  paint(c, 'M-122 7L-159 -20L-116 -11ZM128 23L153 13L143 19Z', shadow);
  // Separate foreground hair planes sweep farther than the eye.
  c.translate(-29 * t, 0);
  paint(
    c,
    'M-640 -195H-44L-36 -109L-113 85L-96 -6L-152 124L-141 39L-213 151L-195 47L-301 154H-640ZM137 -210H640V169L293 172L196 46L211 133L153 44L175 49L112 -126L171 -45Z',
    ink,
  );
  paint(
    c,
    'M-446 -135L-151 -111L-284 11L-194 -29L-346 119L-228 39L-266 111L-166 9L-157 -71L-120 -49L-145 35L-74 -106L-54 -126L-102 -39L-44 -120Z M151 -124L187 -12L162 -42L196 36L204 -15L268 95L250 35L412 110L239 -112Z',
    shadow,
  );
  paint(
    c,
    'M-272 -90L-321 6L-215 -73L-231 -34L-166 -99L-199 -82L-186 -113ZM-134 -80L-165 -4L-122 -64L-130 -27L-97 -94ZM196 -82L203 -24L211 -41L240 11L228 -36L291 10L226 -86Z',
    col,
  );
  paint(
    c,
    'M-63 -172L-65 -89L-106 7L-31 -101L-46 -89L24 -176Z M-10 -133L66 -35L50 -92L123 -20L77 -117Z',
    ink,
  );
  c.restore();
}
function strip(c, key, t, w, h, lean) {
  const [base, col, , , tilt] = art[key];
  const half = Math.min(h * 0.264, w * 0.217),
    s = half / 104;
  const open = ease(t / 0.23) * (1 - ease((t - 0.79) / 0.21));
  if (open < 0.005) return;
  c.save();
  c.translate(w / 2, h * 0.43);
  c.transform(1, Math.sign(tilt) * Math.min(0.115, (h / w) * 0.14), 0, 1, 0, 0);
  const r = half * open;
  c.fillStyle = ink;
  c.fillRect(-w / 2, -r - 6, w, 2 * r + 12);
  c.fillStyle = col;
  c.fillRect(-w / 2, -r - 3, w, 2 * r + 6);
  c.beginPath();
  c.rect(-w / 2, -r, w, 2 * r);
  c.clip();
  c.fillStyle = base;
  c.fillRect(-w / 2, -r, w, 2 * r);
  c.save();
  c.translate((tilt > 0 ? 1 : -1) * w * 0.065, 0);
  const magnify = s * (0.88 + 0.2 * t + 0.16 * ease((t - 0.68) * 4));
  c.scale(tilt > 0 ? -magnify : magnify, magnify);
  gaze(c, key, t, lean);
  c.restore();
  for (let i = 0; i < (lean ? 32 : 79); i++) {
    const side = i % 2 ? -1 : 1,
      y = (((i * 0.618) % 1) - 0.5) * 2 * half;
    const size = (0.24 + (0.5 + 0.5 * Math.sin(i * 3 + t * 14)) * 0.46) * half;
    const origin = (side * w) / 2;
    tri(
      c,
      origin,
      y,
      origin,
      y + 2 + (i % 7) * s,
      origin - side * (w * 0.23 + size * 0.4),
      y - 5,
      i % 5 === 0 ? ivory : i % 3 === 0 ? col : ink,
    );
  }
  const flare = unit(1 - Math.abs(t - 0.68) * 4.4);
  c.globalAlpha *= flare;
  const x = (tilt > 0 ? 1 : -1) * (w * 0.065 + 26 * s);
  const beam = c.createLinearGradient(-w / 2, 0, w / 2, 0);
  beam.addColorStop(0, col + '00');
  beam.addColorStop(0.5, ivory);
  beam.addColorStop(1, col + '00');
  c.fillStyle = beam;
  c.fillRect(-w / 2, -s, w, 3 * s);
  glint(c, x, 0, half * 0.55, ivory);
  c.restore();
}
function lettering(c, key, t, w, h) {
  const [, col] = art[key],
    m = Math.min(w, h);
  const enter = ease((t - 0.1) / 0.23),
    exit = unit((t - 0.7) / 0.3) ** 3;
  const name = POWER_META[key].name.toUpperCase();
  const size = Math.min(m * 0.16, w * 0.145);
  c.save();
  c.translate(w * (0.5 + 1 - enter - exit), h * 0.43 + Math.min(h * 0.255, w * 0.233) + size * 0.17);
  c.rotate(-0.072);
  c.transform(1, 0, -0.19, 1, 0, 0);
  c.font = '1000 ' + size + 'px Montserrat, system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const width = Math.min(c.measureText(name).width, w * 0.82);
  c.scale(Math.min(1, width / c.measureText(name).width), 1);
  const span = c.measureText(name).width / 2;
  const bar = (k, y, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-span * k, y - size * 0.55);
    c.lineTo(span * 1.18, y - size * 0.69);
    c.lineTo(span, y + size * 0.54);
    c.lineTo(-span * 1.2, y + size * 0.61);
    c.fill();
  };
  bar(1.12, size * 0.06, col);
  bar(1.07, 0, ink);
  tri(c, -span * 1.32, 0.62 * size, span * 1.31, 0.46 * size, -span * 0.44, 0.64 * size, ivory);
  c.lineWidth = size * 0.105;
  c.strokeStyle = ink;
  c.strokeText(name, 0, 0);
  c.fillStyle = col;
  c.fillText(name, 0, size * 0.026);
  const g = c.createLinearGradient(0, -size * 0.45, 0, size * 0.4);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.56, ivory);
  g.addColorStop(0.57, col);
  g.addColorStop(1, '#fff');
  c.fillStyle = g;
  c.fillText(name, 0, -size * 0.055);
  c.restore();
}
// One sweeping cut, never a sequence of screen flashes.
export function cutIn(c, key, ms, w, h, lean = false) {
  if (ms < 0 || ms >= 1040 || !art[key]) return;
  const t = ms / 1040,
    [, col] = art[key];
  c.save();
  c.globalAlpha *= Math.min(1, t * 14, (1 - t) * 5);
  c.fillStyle = '#090b1b66';
  c.fillRect(0, 0, w, h);
  if (ms < 630) strip(c, key, ms / 630, w, h, lean);
  if (ms > 420) {
    const p = unit((ms - 420) / 570);
    c.save();
    c.translate(w / 2, h * 0.43);
    c.globalAlpha *= 1 - p;
    const d = Math.hypot(w, h);
    for (let i = 0; i < (lean ? 22 : 52); i++) {
      c.rotate(2.4);
      const r = (0.06 + ease(p) * 0.46 + (i % 6) * 0.022) * d;
      tri(c, r, 0, d * 0.76, -d * (i % 4) * 0.008, d * 0.8, 3, i % 3 ? col + '99' : ivory);
    }
    c.restore();
  }
  lettering(c, key, t, w, h);
  c.restore();
}
