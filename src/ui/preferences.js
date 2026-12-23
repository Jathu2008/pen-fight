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
export function initPreferences() {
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
