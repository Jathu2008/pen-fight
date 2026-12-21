// Arena crests and shared illustration palette.
const tau = Math.PI * 2;
// Shadow, luminous edge, silhouette, orbit count, tilt.
export const art = {
  dimension: ['#184675', '#64ecff', 'rings', 5, 0.1],
  pandora: ['#592055', '#ffd779', 'wheel', 8, 0.1],
  berserker: ['#681621', '#ff8757', 'flame', 7, 0.1],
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
