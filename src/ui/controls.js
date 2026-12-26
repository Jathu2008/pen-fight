import { $, canvas, game, view } from '../runtime.js';
import { rotateTo, movePreview } from '../game/placement.js';
export function initControls() {
  const gain = $('gain');
  try {
    const saved = Number(localStorage.getItem('pf.flickSensitivity'));
    if (saved >= 10 && saved <= 100) gain.value = saved;
  } catch {}
  view.sensitivity = Number(gain.value) / 100;
  $('percent').value = gain.value + '%';
  gain.onchange = () => {
    try { localStorage.setItem('pf.flickSensitivity', gain.value); } catch {}
  };
  gain.oninput = (e) => {
    view.sensitivity = +e.target.value / 100;
    $('percent').value = e.target.value + '%';
    e.target.setAttribute('aria-valuetext', $('percent').value);
  };
  $('snap').onchange = (e) => {
    view.snap = parseInt(e.target.value);
    if (game.state.edit) rotateTo(game.state.edit.degrees);
    for (const [id, dir] of [
      ['ccw', 'left'],
      ['cw', 'right'],
    ]) {
      $(id).textContent = (dir === 'left' ? '↶ ' : '↷ ') + (view.snap || 15) + '°';
      $(id).setAttribute('aria-label', 'Rotate ' + dir + ' ' + (view.snap || 15) + ' degrees');
    }
  };
  for (const [id, sign] of [
    ['cw', 1],
    ['ccw', -1],
  ]) {
    const button = $(id);
    let frame;
    const stop = () => cancelAnimationFrame(frame);
    const step = () => {
      if (game.state.edit) rotateTo(game.state.edit.degrees + sign * (view.snap || 15));
    };
    button.onpointerdown = (e) => {
      if (e.button || !game.state.edit) return;
      stop();
      button.setPointerCapture(e.pointerId);
      step();
      const edit = game.state.edit,
        angle = edit.degrees,
        start = performance.now() + 280;
      const hold = (t) => {
        if (game.paused || game.state.edit !== edit) return;
        if (t > start) rotateTo(angle + (t - start) * sign * 0.1);
        frame = requestAnimationFrame(hold);
      };
      frame = requestAnimationFrame(hold);
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = stop;
    button.onclick = (e) => {
      if (!e.detail) step();
    };
    window.addEventListener('blur', stop);
  }
  const points = new Map();
  let twist, anchor;
  function bearing() {
    const [a, b] = points.values();
    return (Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) * 180) / Math.PI;
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      const edit = game.state.edit;
      if (!edit || game.paused || e.pointerType !== 'touch') return;
      if (!points.size) anchor = { ...edit.pt };
      if (points.size >= 2 || twist) {
        e.stopImmediatePropagation();
        return;
      }
      points.set(e.pointerId, e);
      canvas.setPointerCapture(e.pointerId);
      if (points.size === 2) {
        e.stopImmediatePropagation();
        delete edit.pointer;
        twist = { edit, offset: edit.degrees - bearing() };
        movePreview(anchor);
      }
    },
    true,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!points.has(e.pointerId)) return;
      points.set(e.pointerId, e);
      if (!twist) return;
      e.stopImmediatePropagation();
      if (game.state.edit === twist.edit && points.size === 2) rotateTo(twist.offset + bearing());
    },
    true,
  );
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(
      name,
      (e) => {
        if (!points.delete(e.pointerId)) return;
        if (twist) e.stopImmediatePropagation();
        if (!points.size) twist = null;
      },
      true,
    );
  window.addEventListener('blur', () => {
    points.clear();
    twist = null;
  });
}
