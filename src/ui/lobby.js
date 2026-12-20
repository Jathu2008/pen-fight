import { $, config, game, view } from '../runtime.js';
import { PEN_TYPES } from '../data/pens.js';
import { POWER_META } from '../data/powers.js';
import { createPen, seats } from '../game/roster.js';
import { prepareDesk } from '../render/desk.js';
import { castShadow, finishBarrel } from '../render/pens.js';

let paper, paperKey;
function showDeskInfo() {
  document.body.classList.add('lobby');
  $('learn').disabled = false;
  $('desk-sample')
    .getAnimations?.()
    .forEach((a) => a.cancel());
  if (!view.reduced)
    $('desk-sample').animate?.(
      [
        { opacity: 0.72, transform: 'translateY(7px) rotate(-.7deg)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 310, easing: 'cubic-bezier(.2,.78,.25,1)' },
    );
  const s = game.state.surface;
  view.cache = null;
  $('venue').value = s.kind;
  $('desk-name').textContent = s.name;
  $('desk-note').textContent = s.note;
  $('desk-grip').textContent = s.grip + '  ·  μ ' + s.mu.toFixed(2);
  $('desk-grip').style.setProperty('--amount', Math.round((s.mu / 0.6) * 100) + '%');
  $('desk-material').textContent = {
    classroom: 'Maple wood',
    rain: 'Rain on glass',
    night: 'Lamp-lit glass',
    walnut: 'Dark walnut',
    oak: 'Polished oak',
    worn: 'Battered wood',
    exam: 'Pine veneer',
    lab: 'Epoxy resin',
    formica: 'Laminate',
    mat: 'Soft vinyl',
    glass: 'Tempered glass',
    planks: 'Weathered wood',
  }[s.kind];
  $('dice-result-text').textContent =
    config.humanCount === 1
      ? 'Blue   /   ' +
        PEN_TYPES[config.p1Pen].name +
        '   /   ' +
        (POWER_META[config.humanPowers[1]]?.name || 'Random power')
      : config.humanCount + ' human pens · ' + (seats.length - config.humanCount) + ' CPUs';
  $('btn-roll-dice').textContent = 'Play match   →';
  const preview = $('desk-sample').getContext('2d');
  if (!view.economy) prepareDesk();
  const ratio = view.economy ? 0.75 : 1.5;
  if (preview.canvas.width !== 960 * ratio) {
    preview.canvas.width = 960 * ratio;
    preview.canvas.height = 920 * ratio;
  }
  preview.setTransform(ratio, 0, 0, ratio, 0, 0);
  preview.imageSmoothingQuality = view.economy ? 'low' : 'high';
  if (view.economy) {
    const g = preview.createLinearGradient(0, 0, 800, 880);
    g.addColorStop(0, s.light);
    g.addColorStop(1, s.base);
    preview.fillStyle = g;
    preview.fillRect(0, 0, 960, 920);
  } else
    preview.drawImage(
      view.cache,
      view.deskRatio * 205,
      view.deskRatio * 12,
      view.deskRatio * 755,
      view.deskRatio * 724,
      0,
      0,
      960,
      920,
    );
  const key = config.p1Pen + '-' + ratio;
  if (paperKey === key) {
    preview.drawImage(paper, 0, 0, 960, 920);
    return;
  }
  paperKey = key;
  paper = document.createElement('canvas');
  paper.width = 960 * ratio;
  paper.height = 920 * ratio;
  const c = paper.getContext('2d');
  c.scale(ratio, ratio);
  c.save();
  c.save();
  c.translate(-102, 207);
  c.rotate(-0.17);
  c.shadowColor = '#34293832';
  c.shadowOffsetY = 12;
  c.shadowOffsetX = 3;
  c.shadowBlur = view.economy ? 0 : 18;
  c.fillStyle = '#e6e4de';
  c.fillRect(0, 12, 727, 995);
  c.shadowBlur = 0;
  c.shadowOffsetY = 0;
  c.shadowOffsetX = 0;
  c.fillStyle = '#fffdf6';
  c.fillRect(0, 0, 732, 987);
  c.lineWidth = 1.65;
  c.strokeStyle = '#ccdbe2';
  for (let y = 108; y < 987; y += 46) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(732, y);
    c.stroke();
  }
  c.strokeStyle = '#dca3a7';
  c.beginPath();
  c.moveTo(174, 0);
  c.lineTo(174, 987);
  c.stroke();
  c.strokeStyle = '#4c6386';
  c.lineWidth = 4;
  c.lineCap = c.lineJoin = 'round';
  function line(x, y, u, v) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  c.save();
  c.translate(292, 244);
  c.rotate(0.12);
  for (let i of [-19, 19]) {
    line(i, -60, i + 3, 56);
    line(-60, i, 54, i - 3);
  }
  for (const [x, y] of [
    [-36, -36],
    [0, 0],
    [39, 36],
  ]) {
    line(x - 10, y - 10, x + 10, y + 9);
    line(x - 10, y + 11, x + 10, y - 12);
  }
  for (const [x, y] of [
    [0, -39],
    [-37, 0],
    [37, -2],
  ]) {
    c.beginPath();
    c.ellipse(x, y, 10, 12, 0.32, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = '#658677';
  c.setLineDash([13, 14]);
  c.beginPath();
  c.moveTo(690, 623);
  c.bezierCurveTo(443, 622, 470, 532, 541, 544);
  c.bezierCurveTo(606, 557, 542, 672, 353, 601);
  c.stroke();
  c.setLineDash([]);
  line(351, 600, 378, 594);
  line(351, 600, 368, 622);
  c.restore();
  c.strokeStyle = '#f9f4de';
  c.lineCap = 'round';
  c.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(624, 323);
    c.rotate(0.16 + i * 0.49);
    c.beginPath();
    c.moveTo(0, -49);
    c.lineTo(0, -(i % 2 ? 81 : 106));
    c.stroke();
    c.restore();
  }
  function hero(id, key, x, y, angle, z) {
    const p = createPen(id, x, y, angle, true);
    p.spec = PEN_TYPES[key];
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(z, z);
    castShadow(c, 145, 10, angle);
    finishBarrel(p, 145, 10, c);
    c.restore();
  }
  hero(2, 'akuru', 304, 218, 0.31, 4.35);
  hero(3, 'heavy', 791, 537, -1.18, 4.85);
  hero(1, config.p1Pen, 356, 551, -0.7, 5.1);
  c.restore();
  preview.drawImage(paper, 0, 0, 960, 920);
}

export { showDeskInfo };
