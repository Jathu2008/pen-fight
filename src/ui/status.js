import { game, view } from '../runtime.js';
import { minds } from '../ai/strategy.js';
import { traits } from '../data/pens.js';
import { POWER_META } from '../data/powers.js';
import { tag } from '../game/roster.js';
import { massOf, lengthOf, visible } from '../physics/body.js';
import { clamp, inside } from '../physics/geometry.js';
import { roundRect } from '../render/scene.js';
const labelWidths = new Map();

const glyphs = {
  balance: ['#ffdf92', 'M2 18H22M12 5L6 16H18Z'],
  switcheroo: ['#7be6cf', 'M3 11A9 9 0 0 1 19 6L21 9M21 3V9H15M21 13A9 9 0 0 1 5 18L3 15M3 21V15H9'],
  silencer: ['#ff9f97', 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M5 5L19 19'],
  uncapped: ['#ff9588', 'M2 2L22 22M4 14L7 11M6 16L9 13M11 19L14 16M14 5Q20 0 21 10L19 12'],
  freezer: ['#90dfff', 'M12 2V22M3 7L21 17M3 17L21 7M9 4L12 7L15 4M9 20L12 17L15 20'],
  thunder: ['#ffdb58', 'M14 2L4 14H11L9 22L20 9H13Z'],
  thunderburst: ['#8edfff', 'M12 2L14 9L22 6L17 13L22 18L14 16L12 22L10 16L2 18L7 12L2 6L10 9Z'],
  shield: ['#60f0d7', 'M12 2L21 6V11Q20 18 12 22Q4 18 3 11V6ZM8 11L11 14L16 9'],
  timeturner: ['#ffd88a', 'M5 3H19M5 21H19M7 3V7L17 17V21M17 3V7L7 17V21'],
  melter: ['#ff9059', 'M12 2Q16 6 15 12L19 9Q24 20 12 22Q2 21 5 10L8 13Q8 7 12 2Z'],
  sleeper: ['#ceafff', 'M20 15A9 9 0 0 1 9 4A9 9 0 1 0 20 15ZM15 3H21L15 9H21'],
  invisible: ['#d9ccff', 'M4 21V10A8 8 0 1 1 20 10V21L16 18L12 21L8 18ZM9 10V12M15 10V12'],
  telesoul: ['#ff9cdd', 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12'],
  ringstealer: ['#ffda73', 'M19 15A7 7 0 1 1 5 15A7 7 0 1 1 19 15M7 4L10 2H14L17 4L12 8Z'],
  headstealer: ['#ff9989', 'M3 15L14 4Q20 0 21 10L10 21ZM12 6L18 12M7 8L13 2'],
  collaboration: ['#83ffc4', 'M3 8H21L16 3M21 16H3L8 21'],
  extra: ['#94ddff', 'M3 12H17M12 7L17 12L12 17M21 5V19'],
  used: ['#99aebd', 'M5 12L10 17L20 6'],
  out: ['#a5afbd', 'M5 5L19 19M5 19L19 5'],
};
const paths = {};
function iconHTML(key, n = '') {
  const [col, d] = glyphs[key];
  return (
    '<b class="mark" style="color:' +
    col +
    '"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    d +
    '"/></svg>' +
    n +
    '</b>'
  );
}
function symbol(key, x, y, size) {
  view.ctx.save();
  view.ctx.translate(x - size / 2, y - size / 2);
  view.ctx.scale(size / 24, size / 24);
  view.ctx.strokeStyle = glyphs[key][0];
  view.ctx.lineWidth = 2.6;
  view.ctx.lineJoin = view.ctx.lineCap = 'round';
  view.ctx.stroke((paths[key] ??= new Path2D(glyphs[key][1])));
  view.ctx.restore();
}
function conditions(p) {
  const a = [],
    add = (key, n, label) => a.push({ key, n, label });
  if (p.eliminated) return a;
  if (visible(p) && !inside(p)) add('balance', '', 'Overhanging');
  if (p.invisibleTurns) add('invisible', p.invisibleTurns, 'Away');
  if (game.state.melter?.targets.some((t) => t.player === p.player)) add('melter', '', 'Lava');
  if (game.state.controlledPlayer === p.player) add('telesoul', '', 'Controlled');
  if (p.silence) add('silencer', p.silence, 'Silenced');
  if (p.overdrive) add('freezer', '', '125% force');
  if (p.sleepRounds) add('sleeper', p.sleepRounds, 'Asleep');
  if (p.thunderRounds) add('thunder', p.thunderRounds, 'Thunder Crush · 46% impulse · turns');
  if (p.shieldRounds) add('shield', p.shieldRounds, 'Blocks');
  if (p.recovering) add('timeturner', '', 'Recovering');
  if (p.timeTurner) add('timeturner', p.timeTurner, 'Revives');
  if (p.freezerShotsLeft) add('extra', p.freezerShotsLeft + 1, 'Moves');
  if (p.linked) add('collaboration', '', 'Boosted');
  if (p.capless) add('uncapped', '', 'Uncapped');
  if (p.bank.length) add('ringstealer', p.bank.length, 'Stored powers');
  return a;
}
// Score several positions around each barrel in screen pixels, keeping
// chips clear of other labels and avoiding pen shafts on crowded boards.
const labels = [];
function paintLabels() {
  const w = (view.vertical ? view.DESK_H : view.DESK_W) * view.scale,
    h = (view.vertical ? view.DESK_W : view.DESK_H) * view.scale;
  const shown = [];
  view.ctx.save();
  if (view.vertical) {
    view.ctx.rotate(-Math.PI / 2);
    view.ctx.translate(-view.DESK_H, 0);
  }
  view.ctx.scale(1 / view.scale, 1 / view.scale);
  view.ctx.font = 'bold 11px system-ui';
  view.ctx.textBaseline = 'middle';
  const points = labels.map((p) => {
    const x = (view.vertical ? view.DESK_H - p.y : p.x) * view.scale,
      y = (view.vertical ? p.x : p.y) * view.scale;
    const angle = p.angle + (view.vertical ? Math.PI / 2 : 0),
      len = lengthOf(p) * view.scale * 0.5;
    return { p, x, y, dx: Math.cos(angle) * len, dy: Math.sin(angle) * len };
  });
  for (const { p, x, y, dx, dy } of points) {
    const a = conditions(p),
      label = tag(p.player);
    if (!labelWidths.has(label)) labelWidths.set(label, view.ctx.measureText(label).width);
    const width = labelWidths.get(label) + 18 + a.reduce((s, v) => s + (v.n ? 24 : 16), 0);
    const bias = Math.abs(dy) > Math.abs(dx) ? -1 : 1;
    let best;
    for (const gap of [17, 39, 61, 83]) {
      for (const [i, j] of [
        [0, -1],
        [0, 1],
        [1, 0],
        [-1, 0],
        [1, -1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const l = clamp(
          x + i * (width / 2 + gap - 5) - width / 2,
          4 - view.offsetX,
          w + view.offsetX - width - 4,
        );
        const cy = clamp(y + j * gap, 1, h - 1);
        let score = gap + (i ? bias * 2 : 0) + (j > 0 ? 1 : 0);
        for (const b of shown)
          if (l < b.end + 2 && l + width > b.l - 2 && Math.abs(cy - b.cy) < 20) score += 1000;
        for (const b of points)
          for (let k = -4; k <= 4; k++) {
            const sx = b.x + (b.dx * k) / 4;
            if (sx > l - 4 && sx < l + width + 4 && Math.abs(cy - b.y - (b.dy * k) / 4) < 13) {
              score += 120;
              break;
            }
          }
        if (!best || score < best.score) best = { l, cy, score, end: l + width };
      }
      if (best.score < 100) break;
    }
    shown.push(best);
    const { l, cy } = best;
    if (Math.abs(cy - y) > 23 || Math.abs(l + width / 2 - x) > width / 2 + 16) {
      view.ctx.beginPath();
      view.ctx.moveTo(x, y);
      view.ctx.lineTo(l + width / 2, cy);
      view.ctx.lineWidth = 1.4;
      view.ctx.strokeStyle = '#11223499';
      view.ctx.stroke();
    }
    view.ctx.save();
    view.ctx.translate(l, cy);
    view.ctx.fillStyle = '#303749f5';
    roundRect(view.ctx, 0, -9, width, 18, 6);
    view.ctx.fill();
    view.ctx.beginPath();
    view.ctx.arc(7, 0, 3.3, 0, Math.PI * 2);
    view.ctx.fillStyle = p.colorPrimary;
    view.ctx.fill();
    view.ctx.lineWidth = 1;
    view.ctx.strokeStyle = '#ffffffa0';
    view.ctx.stroke();
    view.ctx.fillStyle = '#fff';
    view.ctx.textAlign = 'left';
    view.ctx.fillText(label, 13, 0.5);
    let cursor = 16 + labelWidths.get(label);
    for (const { key, n } of a) {
      symbol(key, cursor + 7, 0, 14);
      cursor += 16;
      if (n) {
        view.ctx.fillStyle = glyphs[key][0];
        view.ctx.fillText(n, cursor - 1, 0.5);
        cursor += 8;
      }
    }
    view.ctx.restore();
  }
  view.ctx.restore();
}
function rosterChip(el, p) {
  const e = conditions(p),
    meta = POWER_META[p.assignedPower],
    style = minds.get(p.player);
  const badges = e.length ? e : [{ key: p.eliminated ? 'out' : p.used ? 'used' : p.assignedPower }];
  const icon = badges.map((v) => iconHTML(v.key, v.n)).join('');
  const html =
    '<b class="who"><i style="background:' +
    p.colorPrimary +
    '"></i>' +
    tag(p.player) +
    '</b><b class="badges">' +
    icon +
    '</b>';
  if (el._markup !== html) {
    el.innerHTML = html;
    el._markup = html;
  }
  const text = [
    tag(p.player),
    style?.name,
    p.spec.name,
    meta.name + (p.used ? ' (used)' : ''),
    p.eliminated ? 'Out' : '',

    ...e.map((v) => v.label + ' ' + v.n),
  ]
    .filter(Boolean)
    .join(' · ');
  el.title = text + ' — ' + meta.desc + ' ' + traits[p.spec.id].join(' · ');
  el.setAttribute('aria-label', el.title);
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.onclick = () => {
    const dialog = document.getElementById('inspect');
    if (dialog.open) return;
    const state = game.state;
    const refresh = () => {
      if (game.state !== state || state.phase === 'match_over') {
        dialog.close();
        return;
      }
      const rows = document.getElementById('readout');
      document.getElementById('inspect-title').textContent = tag(p.player) + ' · ' + p.spec.name;
      const details = [
        [
          style?.name || 'Human',
          massOf(p).toFixed(1) +
            ' g · ' +
            lengthOf(p) +
            ' × ' +
            p.spec.width +
            ' mm · ' +
            (p.capless ? 'Uncapped' : 'Intact'),
        ],
        traits[p.spec.id],
        [
          meta.name +
            (p.used
              ? ' · Spent'
              : state.round === 1 && !['shield', 'timeturner'].includes(p.assignedPower)
                ? ' · Locked'
                : ''),
          meta.desc,
        ],
        [
          'Current effects',
          conditions(p)
            .map(
              ({ key, label, n }) =>
                label +
                (n ? ' · ' + n : '') +
                (['sleeper', 'silencer', 'invisible'].includes(key)
                  ? ' turns'
                  : key === 'melter'
                    ? ' · ' + Math.max(0, (state.melter.end - game.clock) / 1000).toFixed(1) + ' s'
                    : key === 'timeturner' && !n
                      ? ' · next turn'
                      : key === 'telesoul' || key === 'collaboration' || key === 'freezer'
                        ? ' · this turn'
                        : ''),
            )
            .join('  /  ') || (p.eliminated ? 'Eliminated' : 'None'),
        ],
      ];
      const hash = JSON.stringify(details);
      if (rows.dataset.state === hash) return;
      rows.dataset.state = hash;
      rows.replaceChildren(
        ...details.map(([title, desc]) => {
          const section = document.createElement('section'),
            b = document.createElement('strong'),
            body = document.createElement('p');
          b.textContent = title;
          body.textContent = desc;
          section.append(b, body);
          return section;
        }),
      );
    };
    dialog.showModal();
    const timer = setInterval(refresh, 150);
    dialog.onclose = () => clearInterval(timer);
    refresh();
  };
  el.onkeydown = (ev) => {
    if (['Enter', ' '].includes(ev.key)) {
      ev.preventDefault();
      el.click();
    }
  };
}
// Screen-scaled symbols and short trails keep effects legible on small desks.
// No effect reads hit distances or consumes the gameplay random stream.

export { glyphs, iconHTML, labels, paintLabels, rosterChip, symbol };
