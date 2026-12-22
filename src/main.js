import { redirect } from './physics/motion.js';
import { $, canvas, container, game, view } from './runtime.js';
import { sfx } from './audio.js';
import { surfaces } from './data/desks.js';
import { freeze, wake } from './game/loop.js';
import { bindSoul, finishTurn, randomDesk, roll, startNewMatch } from './game/match.js';
import { commitEdit, movePreview, rotateTo, startEdit } from './game/placement.js';
import { cancelAction, usePower, resolveCast } from './game/powers.js';
import { endPlayback, film } from './game/replay.js';
import { active, living } from './game/roster.js';
import { dist } from './physics/body.js';
import { clamp } from './physics/geometry.js';
import { makeSurface } from './physics/terrain.js';
import { resizeCanvas } from './render/viewport.js';
import { initGuide } from './ui/guide.js';
import { powerButton, showToast, updateHUD } from './ui/hud.js';
import { begin, cancelDrag, dragTo, finishDrag, selectable, toDesk } from './ui/input.js';
import { showDeskInfo } from './ui/lobby.js';
import { initSetup, closeSetup, modal, option, sound } from './ui/setup.js';

import { initControls } from './ui/controls.js';
import { initPreferences } from './ui/preferences.js';
initSetup();
initControls();
initPreferences();
$('bend').oninput = () => {
  const degrees = +$('bend').value;
  if (redirect(game.state.redirect?.caster, degrees)) {
    $('bend-value').value = degrees + '°';
    wake();
  }
};
$('release-strings').onclick = () => {
  if (redirect(game.state.redirect?.caster, +$('bend').value, true)) canvas.focus({ preventScroll: true });
};
// Short UI click, only after a user gesture. Power previews play their own cue.
document.addEventListener(
  'click',
  (e) => {
    const button = e.target.closest('button');
    if (
      !button ||
      button.disabled ||
      button.matches('.testfx,#btn-sound,#active-power-btn,#btn-roll-dice,#apply-place')
    )
      return;
    sfx.init();
    sfx.play('ui');
  },
  true,
);

$('angle').oninput = (e) => rotateTo(+e.target.value - (view.vertical ? 90 : 0));
$('angle-value').onchange = (e) =>
  rotateTo(clamp(Math.round(+e.target.value), 0, 359) - (view.vertical ? 90 : 0));

// Some touch browsers omit the compatibility click after a two-finger rotation.
// Confirm on touch release and suppress its click so a second seat cannot be placed.
const placeButton = $('apply-place');
let placementTouch;
placeButton.addEventListener(
  'touchstart',
  (e) => {
    placementTouch =
      !placeButton.disabled && e.touches.length === 1
        ? { id: e.changedTouches[0].identifier, edit: game.state.edit }
        : null;
  },
  { passive: true },
);
placeButton.addEventListener('touchcancel', () => {
  placementTouch = null;
});
placeButton.addEventListener(
  'touchend',
  (e) => {
    const pending = placementTouch;
    placementTouch = null;
    if (!e.cancelable) return;
    e.preventDefault();
    if (!pending || pending.edit !== game.state.edit || e.touches.length || placeButton.disabled) return;
    const touch = Array.from(e.changedTouches).find((t) => t.identifier === pending.id);
    if (touch && placeButton.contains(document.elementFromPoint(touch.clientX, touch.clientY))) commitEdit();
  },
  { passive: false },
);
placeButton.onclick = commitEdit;
$('undo-place').onclick = cancelAction;
$('flick-mode').onclick = () => {
  if (!game.paused && game.state.phase === 'aim' && active()?.infinity && !active().isCPU) finishTurn();
  canvas.focus({ preventScroll: true });
};
$('bind-soul').onclick = bindSoul;
$('move-pen').onclick = () => {
  if (!game.paused && game.state.phase === 'aim' && !game.state.controlledPlayer && !game.state.drag.active)
    startEdit('relocate', active());
};
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && !e.isPrimary && game.state.drag.touch) {
    cancelDrag();
    showToast('Flick cancelled');
    return;
  }
  if (e.button !== 0 || !e.isPrimary || game.paused || game.state.drag.active) return;
  game.keyboard = null;
  canvas.focus({ preventScroll: true });
  begin(toDesk(e), e.pointerId, e.pointerType);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.isPrimary) dragTo(toDesk(e), e.pointerId);
});
canvas.addEventListener('pointerup', (e) => {
  if (game.state.edit?.pointer === e.pointerId) {
    movePreview(toDesk(e));
    delete game.state.edit.pointer;
    return;
  }
  if (game.state.drag.id === e.pointerId) {
    dragTo(toDesk(e), e.pointerId);
    finishDrag();
  }
});
for (const ev of ['pointercancel', 'lostpointercapture'])
  canvas.addEventListener(ev, (e) => {
    if (game.state.edit?.pointer === e.pointerId) delete game.state.edit.pointer;
    if (game.state.drag.id === e.pointerId) cancelDrag();
  });
canvas.addEventListener('pointerleave', () => {
  if (!game.keyboard) {
    game.state.hoverDeskPt = null;
    wake();
  }
});
canvas.addEventListener('keydown', (e) => {
  if (
    game.paused ||
    !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'n', 'N'].includes(e.key)
  )
    return;
  e.preventDefault();
  const choices = living().filter(selectable);
  const first =
    game.state.edit?.pt ||
    (game.state.phase === 'gravity_pick' ? { x: view.DESK_W / 2, y: view.DESK_H / 2 } : choices[0]);
  if (!first || (game.state.drag.active && game.state.drag.id !== 'keys')) return;
  if (e.key.toLowerCase() === 'n') {
    if (game.state.drag.active || !choices.length) return;
    const current = game.keyboard ? choices.findIndex((p) => dist(p, game.keyboard) < 1) : -1;
    const next = choices[(current + 1) % choices.length];
    game.keyboard = { x: next.x, y: next.y };
    wake();
    return;
  }
  if (!game.keyboard) game.keyboard = { x: first.x, y: first.y };
  if (e.key === 'Enter' || e.key === ' ') {
    if (e.repeat) return;
    if (game.state.edit) return commitEdit();
    if (game.state.drag.id === 'keys') finishDrag();
    else begin({ ...game.keyboard }, 'keys');
  } else {
    const step = e.shiftKey ? 32 : e.altKey ? 1 : 6;
    const x = step * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'));
    const y = step * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp'));
    game.keyboard.x = clamp(game.keyboard.x + (view.vertical ? y : x), -140, view.DESK_W + 140);
    game.keyboard.y = clamp(game.keyboard.y + (view.vertical ? -x : y), -140, view.DESK_H + 140);
    dragTo(game.keyboard, 'keys');
  }
  wake();
});

for (const surface of surfaces) $('venue').add(option(surface.kind, surface.name));
$('venue').onchange = (e) => {
  if (game.paused || game.state.phase !== 'dice_roll' || game.state.dice) return;
  game.state.surface = makeSurface(surfaces.find((s) => s.kind === e.target.value));
  showDeskInfo();
  updateHUD();
  wake();
};
$('btn-replay').onclick = () => {
  if (!film.frames.length || film.playing || game.state.phase !== 'match_over') return;
  film.playing = true;
  film.last = 0;
  film.elapsed = 0;
  $('overlay-result').classList.add('hidden');
  $('playback').hidden = false;
  document.querySelector('header').inert = true;
  $('stop-replay').focus({ preventScroll: true });
  wake();
};
$('stop-replay').onclick = () => endPlayback(true);

$('btn-play-again').onclick = startNewMatch;
$('btn-roll-dice').onclick = roll;
$('another-desk').onclick = () => {
  if (game.state.phase !== 'dice_roll' || game.state.dice || game.paused) return;
  game.state.surface = randomDesk();
  showDeskInfo();
  updateHUD();
  wake();
};
$('cast-one').onclick = () => {
  const s = game.state;
  if (
    !game.paused &&
    s.phase === 'select_target' &&
    s.pendingPower?.key === 'silencer' &&
    s.picks.length === 1
  )
    resolveCast(s.pendingPower, s.picks);
};
$('btn-cancel-action').onclick = cancelAction;
powerButton.onclick = () => usePower();
powerButton.onmouseenter = () => {
  game.hover = true;
  wake();
};
powerButton.onmouseleave = () => {
  game.hover = false;
  wake();
};
powerButton.onfocus = powerButton.onblur = () => wake();
sound.onclick = () => {
  sfx.muted = !sfx.muted;
  if (!sfx.muted) sfx.init();
  if (sfx.output) sfx.output.gain.value = sfx.muted ? 0 : sfx.volume;
  sound.setAttribute('aria-pressed', String(sfx.muted));
  $('icon-sound-on').classList.toggle('hidden', sfx.muted);
  $('icon-sound-off').classList.toggle('hidden', !sfx.muted);
  if (sfx.failed) showToast('Sound unavailable • Play can continue');
};
document.addEventListener('keydown', (e) => {
  if (film.playing) {
    if (e.key === 'Escape') endPlayback(true);
    return;
  }
  if ($('inspect').open || $('academy').open) return;
  if (e.key === 'Escape') {
    if (game.paused) closeSetup();
    else if (game.state.drag.active) cancelDrag();
    else cancelAction();
  }
  if (game.paused && e.key === 'Tab') {
    const list = [...modal.querySelectorAll('button,select,input,summary')].filter(
      (n) => n.offsetHeight && !n.disabled,
    );
    if (document.activeElement === (e.shiftKey ? list[0] : list.at(-1))) {
      e.preventDefault();
      (e.shiftKey ? list.at(-1) : list[0]).focus();
    }
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) freeze();
  else wake();
});
window.addEventListener('blur', cancelDrag);
window.addEventListener('resize', resizeCanvas);
new ResizeObserver(resizeCanvas).observe(container);
document.body.classList.toggle('reduced', view.reduced);
startNewMatch();
resizeCanvas();
initGuide();
