import { palettes } from './palettes.js';
import { $ } from '../runtime.js';
const media = matchMedia('(prefers-color-scheme: dark)');
const valid = (mode) => ['light', 'dark', 'system'].includes(mode);
let account,
  revision = 0,
  queue = Promise.resolve();
export function applyTheme(mode, save = true) {
  if (!valid(mode)) return;
  $('theme').value = mode;
  document.documentElement.dataset.theme = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;
  if (save)
    try {
      localStorage.setItem('pf.theme', mode);
    } catch {}
}
export function applyPalette(key, save = true) {
  const palette = palettes.includes(key) ? key : 'sage';
  document.documentElement.dataset.palette = palette;
  $('palette-' + palette).checked = true;
  if (save) {
    try { localStorage.setItem('pf.palette', palette); } catch {}
  }
}
function initPalettes() {
  const group = $('palette-options');
  for (const key of palettes) {
    const tile = document.createElement('label');
    tile.className = 'palette-tile';
    const input = document.createElement('input');
    input.type = 'radio';
    input.id = 'palette-' + key;
    input.name = 'palette';
    input.value = key;
    input.oninput = () => applyPalette(key);
    const art = document.createElement('span');
    art.className = 'palette-art';
    art.dataset.palette = key;
    art.setAttribute('aria-hidden', 'true');
    art.innerHTML = '<i></i><i></i><i></i>';
    tile.append(input, art, key[0].toUpperCase() + key.slice(1));
    group.append(tile);
  }
  applyPalette(document.documentElement.dataset.palette, false);
}
export function initPreferences() {
  initPalettes();
  let mode;
  try {
    mode = localStorage.getItem('pf.theme');
  } catch {}
  applyTheme(valid(mode) ? mode : 'system', false);
  media.addEventListener('change', () => applyTheme($('theme').value, false));
  $('theme').onchange = (e) => {
    const theme = e.target.value,
      target = account;
    revision++;
    applyTheme(theme);
    if (target)
      queue = queue
        .then(() => target === account && target.write({ theme }))
        .catch(() => target.onError?.());
  };
  globalThis.PenFightPreferences = { connect: connectPreferences };
  if (globalThis.PFAccount) connectPreferences(globalThis.PFAccount);
}
// Supply an authenticated, user-scoped adapter on sign-in. Disconnect with null.
export async function connectPreferences(adapter) {
  const ticket = ++revision;
  account = adapter;
  if (!adapter) return;
  try {
    const record = await adapter.read();
    if (ticket !== revision) return;
    if (valid(record?.theme)) applyTheme(record.theme);
    else await adapter.write({ theme: $('theme').value });
  } catch {
    adapter.onError?.();
  }
}
