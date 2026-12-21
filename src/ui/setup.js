import { iconHTML } from './icons.js';
import { $, config, container, game, lean, view } from '../runtime.js';
import { sfx } from '../audio.js';
import { PEN_TYPES, traits } from '../data/pens.js';
import { profiles } from '../data/personalities.js';
import { PLAYER_COLORS, colorNames } from '../data/players.js';
import { POWER_KEYS, POWER_META } from '../data/powers.js';
import { freeze, wake } from '../game/loop.js';
import { startNewMatch } from '../game/match.js';
import { film } from '../game/replay.js';
import { seats, types } from '../game/roster.js';
import { previewMythic } from '../render/mythic.js';
import { castShadow, finishBarrel } from '../render/pens.js';
import { setTier } from '../render/viewport.js';

function option(value, text) {
  return new Option(text, value);
}
const modal = $('modal-setup'),
  penSelect = $('select-p1-pen'),
  sound = $('btn-sound');
let draft, previous;
let editing = 1;
const design = () => (draft.looks[editing] ??= { model: editing === 2 ? 'speed' : types[editing - 1] });
function chooseModel(id) {
  return id === 1 ? draft.p1Pen : design().model;
}
function refreshStudio() {
  const seatsBox = $('custom-seat');
  seatsBox.replaceChildren();
  if (editing > draft.humanCount) editing = 1;
  for (let i = 1; i <= draft.humanCount; i++) seatsBox.add(option(i, colorNames[i]));
  seatsBox.value = editing;
  $('seat-field').hidden = draft.humanCount === 1;
  penSelect.value = chooseModel(editing);
  previewPen();
}
function previewPen() {
  const spec = PEN_TYPES[chooseModel(editing)],
    col = PLAYER_COLORS[editing],
    p = {
      spec,
      tier: design().tier || 'standard',
      colorPrimary: col.primary,
      colorAccent: col.accent,
      colorDark: col.dark,
    };

  const c = $('pen-preview').getContext('2d');
  for (const button of $('editions').children)
    button.setAttribute('aria-pressed', String(button.dataset.tier === p.tier));
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  function paint() {
    c.save();
    c.translate(660, 140);
    c.scale(8, 8);
    castShadow(c, spec.length, spec.width, 0);
    finishBarrel(p, spec.length, spec.width, c);
    c.restore();
  }
  previewMythic(c, p, paint);
  $('pen-trait').textContent = traits[spec.id].join(' · ');
  c.canvas.setAttribute('aria-label', p.spec.name + ' · ' + p.tier);
}
function renderSetup() {
  for (const b of document.querySelectorAll('.human-btn'))
    b.setAttribute('aria-pressed', String(+b.dataset.humans === draft.humanCount));
  for (const b of document.querySelectorAll('.diff-btn'))
    b.setAttribute('aria-pressed', String(b.dataset.diff === draft.aiDifficulty));
  const count = seats.length - draft.humanCount;
  $('humans-desc').textContent = count
    ? draft.humanCount +
      ' human' +
      (draft.humanCount === 1 ? '' : 's') +
      ' · ' +
      count +
      ' CPU' +
      (count === 1 ? '' : 's')
    : 'Six humans • Pass and play';
  $('ai-diff-section').classList.toggle('hidden', !count);
  refreshStudio();
  $('persona').classList.toggle('hidden', !count);
  const list = $('personalities');
  list.replaceChildren();
  for (const id of seats.slice(draft.humanCount)) {
    const row = document.createElement('div'),
      sel = document.createElement('select'),
      lab = document.createElement('label'),
      note = document.createElement('p');
    lab.textContent = colorNames[id];
    lab.htmlFor = sel.id = 'style-' + id;
    sel.add(option('', 'Auto'));
    for (const [name] of profiles) sel.add(option(name, name));
    sel.value = draft.styles[id] || '';
    sel.onchange = () => {
      draft.styles[id] = sel.value;
      note.textContent = profiles.find((v) => v[0] === sel.value)?.[1] || '';
    };
    sel.onchange();
    row.append(lab, sel);
    list.append(row, note);
  }
  const box = $('human-powers-container');
  box.replaceChildren();
  const reserved = new Set();
  for (let i = 1; i <= draft.humanCount; i++) {
    const key = draft.humanPowers[i];
    if (reserved.has(key)) draft.humanPowers[i] = 'random';
    else if (POWER_META[key]) reserved.add(key);
  }
  function lockPowers() {
    for (const sel of box.querySelectorAll('select'))
      for (const opt of sel.options) {
        const taken = seats.find(
          (id) => id <= draft.humanCount && draft.humanPowers[id] === opt.value && sel.id !== 'power-' + id,
        );
        if (opt.value === 'random') continue;
        opt.disabled = !!taken;
        const m = POWER_META[opt.value];
        opt.textContent = m.name + (taken ? ' · ' + colorNames[taken] : '');
      }
  }
  for (let i = 1; i <= draft.humanCount; i++) {
    const row = document.createElement('div'),
      label = document.createElement('label'),
      sel = document.createElement('select');
    sel.id = label.htmlFor = 'power-' + i;
    label.textContent = colorNames[i];
    sel.add(option('random', 'Random power'));
    for (const key of POWER_KEYS) {
      const m = POWER_META[key];
      sel.add(option(key, m.name));
    }
    sel.value = draft.humanPowers[i] || 'random';
    const description = document.createElement('p');
    description.id = 'note-' + i;
    description.className = 'choice-note';
    sel.setAttribute('aria-describedby', description.id);
    function describe() {
      label.innerHTML = iconHTML(sel.value) + ' ' + colorNames[i];
      description.textContent = POWER_META[sel.value]?.desc || '';
    }
    sel.onchange = () => {
      draft.humanPowers[i] = sel.value;
      describe();
      lockPowers();
    };
    describe();
    row.append(label, sel);
    box.append(row, description);
  }
  lockPowers();
}
function pauseUI(on) {
  document.querySelector('header').inert = on;
  for (const c of container.children) if (c !== modal) c.inert = on;
  modal.classList.toggle('hidden', !on);
}
const sections = ['ruleset', 'studio', 'loadout', 'prefs'];
function selectSection(i) {
  [...$('tabs').children].forEach((b, j) => {
    b.setAttribute('aria-pressed', i === j);
    $(sections[j]).hidden = i !== j;
  });
  $('tabs').parentElement.scrollTop = 0;
}
function openSetup() {
  if (game.paused || film.playing) return;
  previous = document.activeElement;
  game.paused = true;
  freeze();
  editing = 1;
  draft = {
    ...config,
    looks: JSON.parse(JSON.stringify(config.looks)),
    styles: { ...config.styles },
    humanPowers: { ...config.humanPowers },
  };
  $('btn-start-match').textContent = game.state.phase === 'dice_roll' ? 'Apply' : 'Restart match';
  $('quality').value = view.quality;

  $('reduce').checked = view.reduced;
  $('volume').value = sfx.volume * 100;
  selectSection(0);
  renderSetup();
  pauseUI(true);
  $('btn-close-setup').focus();
}
function closeSetup(commit = false) {
  if (!game.paused) return;
  game.paused = false;
  pauseUI(false);
  if (commit) {
    Object.assign(config, draft);
    view.quality = $('quality').value;

    setTier(view.quality === 'low' || (view.quality === 'auto' && lean));
    view.reduced = $('reduce').checked;
    document.body.classList.toggle('reduced', view.reduced);
    sfx.volume = Number($('volume').value) / 100;
    if (sfx.output) sfx.output.gain.value = sfx.muted ? 0 : sfx.volume;
    startNewMatch(true);
  } else {
    previous?.focus({ preventScroll: true });
    wake();
  }
}

function initSetup() {
  for (const button of $('editions').children)
    button.onclick = () => {
      design().tier = button.dataset.tier;
      previewPen();
    };
  for (const spec of Object.values(PEN_TYPES)) penSelect.add(option(spec.id, spec.name));
  $('custom-seat').onchange = (e) => {
    editing = Number(e.target.value);
    refreshStudio();
  };
  [...$('tabs').children].forEach((b, i) => (b.onclick = () => selectSection(i)));
  for (const b of document.querySelectorAll('.human-btn'))
    b.onclick = () => {
      draft.humanCount = +b.dataset.humans;
      renderSetup();
    };
  for (const b of document.querySelectorAll('.diff-btn'))
    b.onclick = () => {
      draft.aiDifficulty = b.dataset.diff;
      renderSetup();
    };
  penSelect.onchange = () => {
    if (editing === 1) draft.p1Pen = penSelect.value;
    else design().model = penSelect.value;
    previewPen();
  };
  $('open-config').onclick = $('btn-setup').onclick = $('btn-open-setup-from-result').onclick = openSetup;
  $('btn-close-setup').onclick = () => closeSetup();
  $('btn-start-match').onclick = () => closeSetup(true);
}
export { draft, initSetup, closeSetup, modal, option, sound };
