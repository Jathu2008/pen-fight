import { $, config } from '../runtime.js';
import { teamFor } from '../game/modes.js';
import { createPen, tag } from '../game/roster.js';
import { paintPenShowcase } from '../render/pen-showcase.js';
import { FORMATION_COLORS } from './setup-formation.js';

// The draw only presents the existing deal. Even in random order the two
// teammates share a row, and the rank on each pen is its actual turn.
export function drawPairs(order, mode) {
  const pairs = new Map();
  order.forEach((id, index) => {
    const team = teamFor(mode, id);
    if (!pairs.has(team)) pairs.set(team, []);
    pairs.get(team).push({id, rank: index + 1});
  });
  return pairs;
}

export function prepareTeamDraw(state) {
  const board = $('dice-face');
  const rows = [];
  for (const [team, pair] of drawPairs(state.order, state.mode)) {
    const row = document.createElement('article');
    row.style.setProperty('--team', FORMATION_COLORS[team - 1]);
    row.className = 'draw-pair';
    const mine = pair.some(({id}) => id <= config.humanCount);
    row.classList.toggle('my-team', mine);
    const badge = document.createElement('strong');
    badge.textContent = mine ? 'Your team' : 'Team ' + team;
    row.append(badge);
    for (const {id, rank} of pair) {
      const player = document.createElement('div');
      const pen = createPen(id, 0, 0, 0, true);
      const canvas = document.createElement('canvas');
      canvas.width = 288;
      canvas.height = 58;
      canvas.setAttribute('aria-label', pen.spec.name + ' · ' + pen.tier);
      paintPenShowcase(canvas.getContext('2d'), pen, 1, true, {yaw: -.06});
      const name = document.createElement('span');
      name.textContent = '#' + rank + '  ' + (id === 1 ? 'You' : tag(id));
      player.append(canvas, name);
      row.append(player);
    }
    rows.push(row);
  }
  board.replaceChildren(...rows);
}

export function revealPairs(count) {
  const rows = $('dice-face').children;
  for (let i = 0; i < count; i++) rows[i].classList.add('dealt');
}
