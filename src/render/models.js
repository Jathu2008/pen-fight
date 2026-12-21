// Profiles follow the upper edge from tail to seal. Reflect around the writing axis.
// Each pair of inscriptions is drawn in a six-unit square, independent of hit geometry.
const designs = [
  // enamel, light, epic profile, mythic profile, epic rune, mythic rune
  [
    '184fb8',
    '80edff',
    '0 3 18 5 30 4 80 4 96 5 100 3',
    '0 1 19 6 25 3 71 4 92 6 100 2',
    'M0 0L3 3 0 6M3 0L6 3 3 6',
    'M0 5L2 1H6L4 3H2L5 5H0',
  ],
  [
    '3265a1',
    '9cd3ff',
    '0 4 10 4 12 5 88 5 90 4 100 4',
    '0 2 9 5 18 3 50 6 82 3 91 5 100 2',
    'M3 0L6 3 3 6 0 3ZM3 0V6',
    'M0 1H6V5H0ZM1 1L3 4 5 1M3 4V6',
  ],
  [
    '243241',
    'ff985f',
    '0 4 7 6 25 6 29 4 69 4 75 6 100 6',
    '0 6 17 6 20 3 32 6 68 6 80 3 86 6 100 5',
    'M0 0H6V3L3 6 0 3ZM3 0V4',
    'M0 6V2L3 0 6 2V6M0 3H6M2 3V6M4 3V6',
  ],
  [
    '072e63',
    'ffda78',
    '0 2 15 4 72 5 89 6 100 4',
    '0 4 7 6 28 3 63 5 80 4 93 6 100 3',
    'M0 1L1 5H5L6 1 4 3 3 0 2 3Z',
    'M0 0L3 3 6 0V5H0ZM3 3V6',
  ],
  [
    '313040',
    'baa5ff',
    '0 4 5 5 27 4 77 4 100 6',
    '0 1 26 5 43 3 75 6 92 4 100 1',
    'M1 0V6L5 3 1 0M5 0V6',
    'M0 2L3 0 6 2 3 6ZM0 2H6M3 0V4',
  ],
  [
    '131f30',
    'ac90ff',
    '0 4 26 6 30 4 72 4 78 6 100 4',
    '0 3 13 5 25 3 40 5 60 5 75 3 87 5 100 3',
    'M5 0Q-3 3 5 6L3 3Z',
    'M0 3Q3 -2 6 3Q3 8 0 3ZM3 0V6',
  ],
  [
    '7baabc',
    '75ffe0',
    '0 3 19 5 70 4 83 5 100 4',
    '0 2 12 5 22 3 37 5 65 4 72 6 100 3',
    'M0 5L2 1 4 5 6 1',
    'M0 6L2 0 4 6 6 0M0 3H6',
  ],
  [
    '651b34',
    'ff6e78',
    '0 2 19 5 26 4 85 4 88 6 100 4',
    '0 1 29 5 74 4 79 7 83 3 100 5',
    'M0 6L6 0M0 2L4 6M2 0L6 4',
    'M0 0L6 6M6 0L0 6M0 3H6M3 0V6',
  ],
  [
    '757b84',
    '91d9ff',
    '0 5 27 5 32 4 68 4 74 5 100 5',
    '0 3 5 6 19 6 24 4 78 4 84 6 100 6',
    'M0 6V0L3 3 6 0V6',
    'M0 0V5H6V0L3 2ZM3 2V6',
  ],
  [
    '0e8fc2',
    'ffb8eb',
    '0 2 12 4 48 5 80 4 96 5 100 3',
    '0 1 21 6 34 3 52 5 64 3 86 6 100 1',
    'M0 4L2 1H6L4 4ZM0 6H5',
    'M0 2L2 0 6 4 4 6ZM0 4L4 0 6 2 2 6Z',
  ],
  [
    '0d544f',
    '7fffea',
    '0 2 20 4 38 4 43 5 81 5 100 2',
    '0 1 18 5 29 3 50 6 71 3 97 5 100 1',
    'M0 3L3 0 6 3 3 6ZM1 3H5',
    'M3 0L4 2 6 3 4 4 3 6 2 4 0 3 2 2Z',
  ],
  [
    '14101c',
    'ffc45e',
    '0 3 10 5 44 5 56 4 88 6 100 4',
    '0 4 10 6 25 4 50 6 72 4 89 6 100 4',
    'M0 6L3 0 6 6M0 4H6',
    'M0 1H6L3 6ZM0 5L3 0 6 5Z',
  ],
  [
    'c4c7ca',
    'c6eeff',
    '0 3 4 4 87 4 92 5 100 3',
    '0 1 31 5 46 3 60 3 69 5 100 1',
    'M1 1L5 5M1 5H5V1',
    'M1 0H5L1 6H5M0 3H6',
  ],
  [
    '513376',
    'ff9bdf',
    '0 3 11 5 19 4 49 5 78 4 100 5',
    '0 2 12 6 30 4 47 6 58 4 81 6 100 2',
    'M1 6V1L5 0V5M0 5H2M4 4H6',
    'M0 4V2L3 5 6 2V4M3 0V6',
  ],
  [
    '995622',
    'c3ff87',
    '0 4 20 5 23 4 68 5 94 4 100 3',
    '0 2 8 5 16 3 39 5 57 4 84 6 100 2',
    'M3 6V0M0 1L3 4 6 1',
    'M3 6V0L0 3H6L3 0M1 5H5',
  ],
  [
    '324995',
    'ffb668',
    '0 2 9 4 31 5 76 4 94 6 100 2',
    '0 1 12 6 25 3 39 6 63 4 77 6 100 1',
    'M0 0H6L0 6H6Z',
    'M0 3L6 1 2 6 3 0 6 5Z',
  ],
];
export const light = (i) => '#' + designs[i][1];
const metal = ['#313543', '#e2edfc', '#ffffff', '#8c9ba6', '#303849', '#9dabbe'];
const brass = ['#59331a', '#ffdd87', '#fff4cd', '#cb9243', '#613317', '#f6ca78'];
const clear = ['#374354bf', '#ffffffdb', '#f4fafa56', '#aec5cb70', '#5e7586a2', '#ebffffd3'];
const rubber = ['#111621', '#45475a', '#272d36', '#10111d', '#313541'];
const grooves = new Map();
function rune(c, str, x, y, size, col) {
  if (!grooves.has(str)) grooves.set(str, new Path2D(str));
  c.save();
  c.translate(x, y);
  c.scale(size / 6, size / 6);
  c.lineJoin = 'round';
  c.strokeStyle = col;
  c.lineWidth = 0.89;
  c.stroke(grooves.get(str));
  c.restore();
}
export function model(p, L, W, c) {
  const i = p.spec.index,
    [tone, shine, epic, mythic, e, m] = designs[i],
    glow = '#' + shine;
  const ornate = p.tier === 'epic' || p.tier === 'mythic',
    rare = p.tier === 'mythic',
    h = L / 2;
  const enamel = ['#101628', '#' + tone, glow, '#' + tone, '#131721', '#' + tone];
  const rim = i === 3 || i === 11 || i === 14 ? brass : metal;
  function finish(cols, w = 10, y = 0) {
    const g = c.createLinearGradient(0, y - w / 2, 0, y + w / 2);
    cols.forEach((col, j) => g.addColorStop(j / (cols.length - 1), col));
    return g;
  }
  function tube(x, end, w, col, r = 1, y = 0) {
    c.fillStyle = finish(col, w, y);
    c.beginPath();
    c.roundRect(x, y - w / 2, end - x, w, r);
    c.fill();
  }
  function shape(coords, fill, stroke, width = 0.32) {
    c.beginPath();
    for (let j = 0; j < coords.length; j += 2) c.lineTo(coords[j], coords[j + 1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function clip(x, end, col) {
    shape(
      [end, -4, end - 2, -7, x + 3, -7 - (i % 3) * 0.37, x, -5.65, x + 4, -5, end - 6, -5.8, end - 5, -4],
      finish(col, 3, -6),
      '#152032',
    );
  }
  function grip(x, end, col, step) {
    tube(x, end, 9.5, col, 2);
    for (let t = x + 2; t < end - 1; t += step) tube(t, t + 0.45, 9.25, rim, 0.1);
  }
  const cap = [34, 40, 32, 54, 60, 42, 49, 45, 36, 44, 49, 56, 35, 39, 42, 48][i];
  const seal = h - cap;
  const end = p.capless ? h - 11 : h - 13;
  c.save();
  if (!ornate) {
    const see = [0, 1, 6, 7, 10, 12, 13].includes(i);
    const retract = [2, 3, 7, 8, 13, 15].includes(i);
    const body = i === 9 ? ['#a4b7cd', '#fff', '#e0ebff', '#c3d2e2'] : i === 8 ? metal : see ? clear : enamel;
    tube(-h, end, i === 12 ? 7.9 : i === 11 ? 10 : 8.8, body, i === 11 ? 4 : 1.6);
    if (see) {
      tube(-h + 4, end, 2.7, i === 6 ? metal : rubber);
      tube(-h + 5, end, 0.65, clear, 0.2, -2.7);
    }
    tube(-h, -h + ([0, 9].includes(i) ? 17 : 6), 8.6, i === 11 ? brass : enamel, 2);
    if (i === 0) tube(-h + 22, -h + 44, 8.7, metal);
    if (i === 4) {
      tube(-37, -16, 4, rubber, 2);
      tube(-6, -4, 9.2, rubber);
    }
    if (i === 5) {
      tube(-60, -54, 3, enamel);
      tube(-71, -65, 4, enamel);
    }
    if (i === 10) {
      tube(-50, -17, 5, enamel, 1);
      for (let x = -47; x < -20; x += 4) tube(x, x + 0.6, 4, metal);
    }
    if (i === 11) {
      tube(-68, -65, 9.8, brass);
      tube(-43, -41, 10, brass);
    }
    if (i === 14)
      for (let j = 0; j < 5; j++) {
        c.strokeStyle = j % 2 ? '#efbe74' : '#6f300b';
        c.lineWidth = 0.32;
        c.beginPath();
        c.moveTo(-64, j - 2.5);
        c.bezierCurveTo(-35, j + 1, -18, j - 6, 26, j - 1);
        c.stroke();
      }
    if (retract || p.capless) {
      const g = h - (i === 8 ? 46 : 39);
      if (retract) {
        grip(g, h - 11, i === 8 ? metal : rubber, [1.7, 2.1, 4.3, 3.7][i % 4]);
        tube(g - 3, g, 9, rim);
      } else tube(h - 30, h - 10, 8, enamel);
      shape([h - 12, -4, h - 3, -1.4, h, -0.6, h, 0.6, h - 3, 1.4, h - 12, 4], finish(rim));
      if (!p.capless) {
        tube(-h, -h + 11, i === 15 ? 8 : 6, i === 15 ? clear : rim);
        tube(-h + 9, -h + cap, 9.7, i === 3 || i === 8 ? metal : enamel, 2);
        clip(-h + 14, -h + cap - 2, rim);
      }
    } else {
      tube(seal, h, 10, i === 1 || i === 12 ? clear : enamel, i === 11 ? 4 : 2);
      tube(seal, seal + (i === 11 ? 4 : 1.3), 10.1, rim);
      if (i === 4) {
        c.strokeStyle = '#11121c';
        c.lineWidth = 1.6;
        c.beginPath();
        c.roundRect(seal + 4, -7, cap - 10, 5, 2);
        c.stroke();
      } else clip(seal + 4, h - 3, [0, 5, 9].includes(i) ? enamel : rim);
    }
    if (!see || i === 0) {
      c.font = 'bold 2.65px sans-serif';
      c.fillStyle = i === 9 || i === 0 ? '#243450' : '#fff';
      c.textAlign = 'center';
      c.fillText(p.spec.name.toUpperCase(), i === 0 ? -39 : 0, 1);
    }
  } else {
    const profile = (rare ? mythic : epic).split(' ').map(Number),
      edge = [],
      reverse = [];
    const x0 = -h + 3,
      span = end - x0 + 2;
    for (let j = 0; j < profile.length; j += 2) {
      const x = x0 + (profile[j] * span) / 100,
        r = profile[j + 1];
      edge.push(x, -r);
      reverse.unshift(x, r);
    }
    const steel = rare ? brass : metal;
    const core = rare ? ['#130d27', glow, '#' + tone, '#19162b', '#100c21', glow] : enamel;
    shape([...edge, ...reverse], finish(core, 12), rare ? glow : '#222535', 0.4);
    tube(-h, -h + 6, 7 + (i % 4), steel, 2);
    if (!rare) {
      // Epic editions carry a shorter inscription on exposed metal and a machined grip.
      const x = -47 + (i % 6) * 4,
        gap = 5 + (i % 3);
      tube(-h, -h + 10 + (i % 4) * 3, 6 + (i % 4), steel, i % 3);
      tube(-h + 11, -h + 15, 9, enamel);
      for (let j = 0; j < 5; j++) {
        const xx = x + gap * j;
        rune(c, e, xx + 0.35, -1.55, 3.6, '#121427');
        rune(c, e, xx, -2, 3.6, '#fff2c2');
      }
      const g = x + gap * 5 + 3;
      if (i % 4 === 0) grip(g, g + 26, rubber, 2 + i * 0.2);
      if (i % 4 === 1)
        for (let x = g; x < g + 23; x += 4) shape([x, -4, x + 4, 4, x + 6, 4, x + 2, -4], finish(metal));
      if (i % 4 === 2) tube(g, g + 16, 10, steel, 3);
      if (i % 4 === 3) for (let j = 0; j < 4; j++) tube(g + j * 5, g + j * 5 + 3, 10 - j * 0.8, enamel, 1);
      if (!p.capless) {
        const start = h - 20 - ((i * 7) % 26);
        tube(start, h, 9 + (i % 3), enamel, i % 5);
        tube(start, start + 2 + (i % 3), 10.5, steel);
        clip(start + 3, h - 2, i % 2 ? brass : metal);
        if (i % 2) tube(h - 8, h - 5, 10, steel);
        rune(c, e, h - 16, -2.5, 5, '#fffbde');
      } else shape([end - 4, -4, h, 0, end - 4, 4], finish(steel), glow);
    } else {
      // Mythic relics have sculpted crests, a recessed inscription and articulated tails.
      const k = -h + 10 + (i % 5) * 3;
      for (const side of [-1, 1]) {
        c.save();
        c.scale(1, side);
        if (i % 3 === 0) shape([-h + 2, 0, k, -5, k + 8, -3.6, k + 2, -3, k + 7, -1.5], finish(steel), glow);
        if (i % 3 === 1) for (let j = 0; j < 4; j++) tube(-h + 4 + j * 4, -h + 6 + j * 4, 6 + j * 1.5, brass);
        if (i % 3 === 2) shape([-h + 1, -1, k - 1, -7, k + 17, -4, k, -4], glow, '#261530');
        c.restore();
      }
      const left = -41 + (i % 4) * 2,
        right = 10 + (i % 3) * 3;
      tube(left - 3, right + 3, 6.3, ['#050a18', '#242537', '#090b17'], 0.4);
      for (let x = left; x < right - 3; x += 7) rune(c, m, x, -2, 4, glow);
      for (const x of [left - 4, right + 2]) tube(x, x + 1.3, 9, steel);
      if (!p.capless) {
        const root = h - (32 + (i % 6) * 3);
        tube(root + 1, h, 9.4, core, 3);
        for (let a = 0; a < 2 + (i % 4); a++) tube(root + a * 2, root + a * 2 + 0.7, 10, steel);
        c.save();
        c.translate(h, 0);
        const trim = finish(steel),
          obsidian = '#150e29';
        function gem(x, y, r) {
          shape([x - r, y, x, y - r, x + r, y, x, y + r], glow, obsidian, 0.6);
        }
        function orb(x, r) {
          c.beginPath();
          c.arc(x, 0, r, 0, 7);
          c.fillStyle = finish(core);
          c.fill();
          c.strokeStyle = glow;
          c.lineWidth = 0.6;
          c.stroke();
        }
        switch (i) {
          case 0:
            for (let j = 0; j < 3; j++) {
              let x = -j * 10;
              shape([x, 0, x - 15, -8, x - 10, 0, x - 15, 8], trim, glow);
            }
            break;
          case 1:
            for (const x of [-27, -15, -5]) orb(x, 5);
            gem(-15, 0, 3);
            break;
          case 2:
            for (let j = 0; j < 4; j++) tube(-31 + j * 8, -24 + j * 8, 14 - j, metal, 0.5);
            break;
          case 3:
            shape([-29, 5, -33, -8, -22, -3, -16, -10, -10, -3, -2, -8, -5, 5], trim, '#ffecb7');
            gem(-16, -2, 4);
            break;
          case 4:
            shape([-39, -8, -9, -4, 0, 0, -9, 4, -39, 8, -24, 0], trim, glow);
            orb(-10, 4);
            break;
          case 5:
            orb(-15, 8);
            c.fillStyle = obsidian;
            c.beginPath();
            c.arc(-12, 0, 7, 0, 7);
            c.fill();
            break;
          case 6:
            for (let j = 0; j < 6; j++) gem(-5 - j * 5, 3 * Math.sin(j * 1.35), 4);
            break;
          case 7:
            tube(-32, -29, 17, brass);
            for (let j = 0; j < 4; j++) gem(-5 - j * 7, 0, 4.4);
            break;
          case 8:
            shape([-33, -6, -21, -8, -10, -6, -12, 3, -21, 9, -30, 3], trim, glow);
            gem(-21, 0, 5);
            break;
          case 9:
            for (const y of [-1, 1]) shape([-40, y * 8, -3, 0, -21, y * 7], trim, glow);
            gem(-23, 0, 4);
            break;
          case 10:
            orb(-17, 7);
            shape([-33, 3, -16, -3, -2, -4, -16, 3], trim, glow);
            break;
          case 11:
            for (let j = 0; j < 5; j++) tube(-32 + j * 6, -29 + j * 6, 15 - j * 1.7, brass, 2);
            break;
          case 12:
            for (let j = 0; j < 3; j++) shape([-34, -8 + j * 5, -1, 0, -34, -4 + j * 5], finish(clear), glow);
            break;
          case 13:
            for (let j = 0; j < 9; j++) {
              let x = -5 - 4 * j;
              tube(x, x + 2, 9 + 7 * Math.sin(j * 1.6), j % 2 ? metal : brass);
            }
            break;
          case 14:
            for (let j = 0; j < 5; j++) {
              const x = -7 - j * 5;
              for (const s of [-1, 1]) shape([x, 0, x - 5, s * 7, x - 12, s * 6], trim, glow);
            }
            break;
          case 15:
            for (let j = 0; j < 3; j++) {
              c.save();
              c.translate(-14, 0);
              c.rotate((j * Math.PI) / 3);
              shape([-10, 0, 0, -3, 10, 0, 0, 3], trim, glow);
              c.restore();
            }
            gem(-14, 0, 4);
            break;
        }
        c.restore();
      } else shape([end - 4, -4, h, 0, end - 4, 4], finish(steel), glow);
    }
  }
  tube(
    -h + 7,
    -h + 9.2,
    8.6,
    [p.colorDark || '#16213d', p.colorAccent || '#fff', p.colorPrimary || '#7859cd'],
    0.3,
  );
  c.restore();
}
