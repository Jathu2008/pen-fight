import { draft, closeSetup } from './setup.js';
import { drawCancelZone, touchPull } from './touch-flick.js';
import { sfx } from '../audio.js';
import { cutIn, sceneMs } from '../render/cinematic.js';
import { $, MIN_PULL, config, game, view } from '../runtime.js';
import { PEN_TYPES, traits, tips } from '../data/pens.js';
import { colorNames } from '../data/players.js';
import { POWER_KEYS, POWER_META, passive } from '../data/powers.js';
import { roll, startNewMatch } from '../game/match.js';
import { createPen, seats, types } from '../game/roster.js';
import { moving } from '../physics/body.js';
import { integrate, launch } from '../physics/motion.js';
import { castShadow, finishBarrel } from '../render/pens.js';
import { iconHTML } from './status.js';

function initGuide() {
  const dialog = $('academy'),
    body = $('ga-body'),
    next = $('advance'),
    back = $('prev');
  let step, model, power, animation, settings;
  const advice = {
    phoenix:
      'Silence can stop your rebirth. After returning, keep the side of your barrel out of the firing line.',
    infinity:
      'Activate before a rival lines up a long shot. Ranged powers and point-blank hits can still get through.',
    rewind:
      'Use it after a rival takes the centre. Shields hold their ground. On a smaller desk, positions scale to fit.',
    puppet: 'Drag the angle slider, check the new arrow, then release. A relocation wastes the strings.',
    zero: 'Use a light flick. Even your own pen coasts until it leaves the field or collides.',
    reaper:
      'A revival is a save. Predict a vulnerable pen and finish it yourself. Your prediction can pass through a shield.',
    gates:
      'You cannot relocate between flicks. Use the first to line up the second. Existing strength caps still apply.',
    exchange: 'Inspect their trait first. Your pen model, equipped power, and cap stay with you.',
    erasure: 'This clears harmful effects too. Erasing a sleeping rival can wake them up.',
    dimension: 'Watch your exit. A second fall is final.',
    pandora: 'Open early to see both options. Stored powers can be stolen.',
    berserker: 'Close the distance before you attack. Aim drift matters more on long shots.',
    polarity: 'Get between a cluster and the centre so the wave pushes them toward the edge.',
    anchor: 'Brace against incoming hits, but watch for Thunder Burst. It can still eliminate you.',
    hypnosis: 'Pick a pen that needs a precise escape. Only the cast is announced.',
    blackhole: 'Tap inside the highlighted region. The pull also moves you, so leave room for a follow-up.',
    quickclaw: 'Use this late in the round to act twice in quick succession.',
    borrowed: 'Finish the last opponent before the skipped turn comes due.',
    roulette: 'Try this from a safe spot where even a weak flick can help.',
    switcheroo:
      'Trade an exposed edge for a central position. Then flick or relocate. Each pen keeps its traits and effects.',
    silencer:
      'Choose two threats, or cast after one pick. You can even interrupt a charged guard or prevent revival.',
    freezer: 'Line up with a relocation, then flick twice. Falling off ends your sequence.',
    thunder:
      'An incoming hit knocks out the attacker. Your own hits cannot trigger it. Stay where rivals need to pass.',
    thunderburst: 'Wait for a cluster. Judge the distance by eye. A miss spends the power.',
    melter:
      'Move out of lava before time runs out or lose your pen. Sleeping pens cannot dodge. Be ready to play your two moves after the countdown.',
    timeturner:
      'Your first knockout triggers this automatically. For the next two turns, aim carefully. You cannot relocate and force is capped at 30%.',
    shield: 'Each incoming power spends one block. Physical hits can still push you off.',
    invisible:
      'Activation counts as turn one. Pick a safe return spot. Protection softens hits but leaves you vulnerable to powers. You cannot collide or be targeted while away.',
    sleeper: 'Select a close rival or sweep the group. Sleeping pens can still be pushed.',
    telesoul:
      'Bind and pass instead of flicking to replace your host if you fall this round. Otherwise choose a rival near the edge. Their passive stays with them and their original active remains available.',
    ringstealer:
      'Sweep counts even a tip in reach. Shields block theft. Spent powers and off-desk pens are excluded. Use stolen actives in the vault. Passives apply automatically.',
    headstealer:
      'Aim for a line of pens. The cap leaves the desk and the rolling barrel can push the next pen.',
    collaboration: 'Arrange two pens for a chain hit. A shield can block forced repositioning.',
  };
  function leave() {
    sfx.stopPreview();
    cancelAnimationFrame(animation);
    dialog.close();
  }
  function open(fromOptions = false) {
    if (dialog.open || (!fromOptions && (game.paused || game.state.phase !== 'dice_roll' || game.state.dice)))
      return;
    settings = fromOptions ? draft : config;
    model = settings.p1Pen;
    power =
      settings.humanPowers[1] ||
      ['shield', ...POWER_KEYS].find(
        (k) => !seats.some((i) => i > 1 && i <= settings.humanCount && settings.humanPowers[i] === k),
      );
    step = 0;
    dialog.showModal();
    render();
  }
  $('learn').onclick = () => open();
  $('options-guide').onclick = () => open(true);
  $('leave').onclick = leave;
  dialog.oncancel = (e) => {
    e.preventDefault();
    leave();
  };
  back.onclick = () => {
    if (step) {
      step--;
      render();
    }
  };
  next.onclick = () => {
    if (step < 3) {
      step++;
      render();
      return;
    }
    settings.p1Pen = model;
    settings.humanPowers[1] = power;
    leave();
    if (settings === draft) closeSetup(true);
    else startNewMatch(true);
    roll();
  };
  function render() {
    sfx.stopPreview();
    cancelAnimationFrame(animation);
    next.textContent = ['Pick a pen', 'Pick a power', 'Review', 'Start match'][step];
    back.disabled = !step;
    $('progress').textContent = step + 1 + ' / 4';
    body.innerHTML =
      '<h2 id="lesson" tabindex="-1">' +
      ['Last pen standing', 'Choose a pen', 'Choose a power', 'Ready to play?'][step] +
      '</h2>';
    if (!step) practice();
    else if (step === 3) {
      body.insertAdjacentHTML(
        'beforeend',
        '<p>Blue · ' +
          game.state.surface.name +
          ' · ' +
          settings.humanCount +
          ' human player' +
          (settings.humanCount === 1 ? '' : 's') +
          '</p><div class="ga-cols"><div class="ga-info" id="modelInfo"></div><div class="ga-info" id="powerInfo"></div></div><p>Turn order is shuffled. Tap to place. Twist with two fingers or hold a rotation button. Choose Free or a snap angle, then confirm. Reduce the flick slider for a gentler shot. Pull back from the centre for accuracy or an end for spin. Then flick or relocate. Tap your roster icon to check effects.</p>',
      );
      showModel($('modelInfo'));
      showPower($('powerInfo'));
    } else {
      const pens = step === 1;
      body.insertAdjacentHTML(
        'beforeend',
        '<p>' +
          (pens
            ? 'All 16 pens share the same base stats. Scroll and tap a model to explore its starting trait.'
            : 'Choose one of ' +
              POWER_KEYS.length +
              ' powers. Actives unlock in round two. Each has one use except Russian Roulette, which gets two. Passive powers trigger automatically. Local range extends from both tips. Touching either circle counts once. Missed casts are spent.') +
          '</p><div class="ga-cols"><div class="ga-info" aria-live="polite" id="detail"></div><div class="ga-menu" role="group" aria-label="Choices"></div></div>',
      );
      const menu = body.querySelector('.ga-menu');
      for (const k of pens ? ['normal', ...types.filter((t) => t !== 'normal')] : [...POWER_KEYS, 'random']) {
        const b = document.createElement('button'),
          m = POWER_META[k];
        const taken =
          !pens &&
          k !== 'random' &&
          seats.find((i) => i > 1 && i <= settings.humanCount && settings.humanPowers[i] === k);
        b.dataset.key = k;
        b.disabled = !!taken;
        b.innerHTML =
          (pens ? '' : iconHTML(k)) +
          (pens ? PEN_TYPES[k].name : m ? m.name : 'Random') +
          '<span>' +
          (pens
            ? traits[k][0]
            : taken
              ? 'Taken by ' + colorNames[taken]
              : !m
                ? 'Surprise me'
                : passive(k)
                  ? 'Automatic'
                  : 'Active') +
          '</span>';
        b.onclick = () => {
          if (pens) model = k;
          else power = k;
          refresh();
          if (!view.reduced)
            $('detail').animate?.(
              [
                { opacity: 0.7, translate: '5px 0' },
                { opacity: 1, translate: '0 0' },
              ],
              { duration: 205, easing: 'ease-out' },
            );
        };
        menu.append(b);
      }
      function refresh() {
        for (const b of menu.children)
          b.setAttribute('aria-pressed', b.dataset.key === (pens ? model : power));
        (pens ? showModel : showPower)($('detail'));
      }
      refresh();
      const chosen = menu.querySelector('[aria-pressed=true]');
      if (chosen)
        menu.scrollTop = Math.max(0, chosen.offsetTop - menu.firstChild.offsetTop - menu.clientHeight / 2);
    }
    body.scrollTop = 0;
    $('lesson').focus({ preventScroll: true });
  }
  function showModel(el) {
    const spec = PEN_TYPES[model],
      [trait, desc] = traits[model];
    el.innerHTML =
      '<canvas width="660" height="112" id="sample" aria-hidden="true"></canvas><small>' +
      spec.name +
      ' · Always on</small><h3>' +
      trait +
      '</h3><p>' +
      desc +
      '</p><p class="ga-tip">' +
      tips[model] +
      '</p>';
    const c = $('sample').getContext('2d');
    c.translate(330, 60);
    c.scale(4, 4);
    castShadow(c, 145, 10, 0);
    finishBarrel(
      { ...createPen(1, 0, 0, 0, true), spec, tier: settings.looks[1]?.tier || 'standard' },
      spec.length,
      spec.width,
      c,
    );
  }
  function showPower(el) {
    sfx.stopPreview();
    cancelAnimationFrame(animation);
    const m = POWER_META[power];
    el.innerHTML = m
      ? '<div id="symbol" aria-hidden="true">' +
        iconHTML(power) +
        '</div><small>' +
        (passive(power) ? 'Automatic' : 'Active') +
        ' power</small><h3>' +
        m.name +
        '</h3><p>' +
        m.desc +
        '</p><p class="ga-tip">' +
        advice[power] +
        '</p>'
      : '<small>Power draw</small><h3>Random</h3><p>Get one of the unclaimed powers when the match begins. Check your roster icon to see what you drew.</p>';
    if (!m) return;
    el.insertAdjacentHTML(
      'beforeend',
      '<button type="button" class="testfx" aria-label="Preview power sound and animation"><canvas width="600" height="352" aria-hidden="true"></canvas>Preview</button>',
    );
    const button = el.querySelector('.testfx'),
      c = button.querySelector('canvas').getContext('2d');
    const selected = power;
    function frame(t) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, 600, 352);
      cutIn(c, selected, t * sceneMs, 600, 352, view.economy || view.reduced);
    }
    const pose =
      {
        gates: 0.7,
        erasure: 0.51,
        timeturner: 0.68,
        ringstealer: 0.7,
        roulette: 0.76,
        headstealer: 0.43,
        invisible: 0.39,
        quickclaw: 0.69,
        switcheroo: 0.73,
        shield: 0.56,
        melter: 0.64,
        pandora: 0.68,
      }[selected] ?? 0.61;
    frame(pose);
    button.onclick = () => {
      cancelAnimationFrame(animation);
      sfx.init();
      const play = () => {
        if (button.isConnected && dialog.open) sfx.previewPower(selected);
      };
      if (sfx.ctx?.state === 'suspended') sfx.ctx.resume().then(play, () => {});
      else play();
      const start = performance.now();
      let last = -Infinity;
      function tick(now) {
        const t = Math.max(0, (now - start) / sceneMs);
        if (!button.isConnected) return;
        if (t >= 1 || view.reduced) {
          frame(pose);
          return;
        }
        if (!view.economy || now - last >= 31) {
          frame(t);
          last = now;
        }
        animation = requestAnimationFrame(tick);
      }
      animation = requestAnimationFrame(tick);
    };
  }
  function practice() {
    body.insertAdjacentHTML(
      'beforeend',
      '<p>In round one, knocking another pen off eliminates you. From round two, use powers and clear the desk. At three survivors it shrinks. Each turn, flick or relocate. Moving and rotating into place uses the turn.</p><canvas id="drill" width="1200" height="750" aria-label="Practice desk. Pull left from blue and release, or use Try flick."></canvas><p id="feedback" role="status">Pull blue left to hit red. On touch, lift inside the ring to cancel, or tap the desk with a second finger.</p><div class="trial"><button id="demo">Try flick</button><button id="retry">Reset</button></div>',
    );
    const board = $('drill'),
      c = board.getContext('2d'),
      msg = $('feedback');
    let world, p, q, drag, frames;
    function reset() {
      cancelAnimationFrame(animation);
      drag = null;
      frames = 0;
      p = createPen(1, 410, 375, Math.PI / 2, true);
      p.spec = PEN_TYPES[model];
      q = createPen(2, 850, 375, Math.PI / 2, true);
      world = { pens: [p, q], contacts: new Set() };
      msg.style.minHeight = '';
      msg.textContent =
        'Pull blue left to hit red. On touch, lift inside the ring to cancel, or tap the desk with a second finger.';
      draw();
    }
    function draw() {
      c.clearRect(0, 0, 1200, 750);
      c.strokeStyle = '#ffffff12';
      c.lineWidth = 2;
      for (let x = 0; x <= 1200; x += 75) c.strokeRect(x, 0, 75, 750);
      for (let y = 0; y <= 750; y += 75) c.strokeRect(0, y, 1200, 75);
      for (const a of world.pens)
        if (!a.eliminated) {
          c.save();
          c.translate(a.x, a.y);
          c.fillStyle = a === p ? '#80c7ff' : '#ff8884';
          c.font = 'bold 40px system-ui';
          c.textAlign = 'center';
          c.fillText(a === p ? 'YOU' : 'RIVAL', 0, -119);
          c.rotate(a.angle);
          castShadow(c, 145, 16, a.angle);
          finishBarrel(a, 145, 16, c);
          c.restore();
        }
      if (drag) {
        if (drag.touch) drawCancelZone(c, drag, drag.scale);
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - drag.dx, p.y - drag.dy);
        c.strokeStyle = '#8fe9db';
        c.lineWidth = 10;
        c.stroke();
      }
    }
    function fire(dx, dy) {
      drag = null;
      if (Math.hypot(dx, dy) < MIN_PULL) {
        draw();
        return;
      }
      launch(p, p, dx, dy, 0);
      msg.textContent = 'Watch where both pens stop.';
      function tick() {
        for (let i = 0; i < (view.reduced ? 900 : 2); i++) {
          integrate(world);
          frames++;
          if (frames >= 900 || !world.pens.some((a) => !a.eliminated && moving(a))) break;
        }
        draw();
        if (frames < 900 && world.pens.some((a) => !a.eliminated && moving(a)))
          animation = requestAnimationFrame(tick);
        else
          msg.textContent = q.eliminated
            ? 'Knockout! Delivering the final hit wins even if both pens fall.'
            : p.eliminated
              ? 'Over the edge! Try a shorter pull.'
              : q.x > 860
                ? 'Contact! Try a stronger pull for a knockout.'
                : 'Try pulling straight left, then release.';
      }
      tick();
    }
    function pos(e) {
      const r = board.getBoundingClientRect();
      return [((e.clientX - r.left) * 1200) / r.width, ((e.clientY - r.top) * 750) / r.height];
    }
    board.onpointerdown = (e) => {
      if (!e.isPrimary) {
        if (drag?.touch) reset();
        return;
      }
      if (frames) reset();
      const [x, y] = pos(e);
      if (Math.abs(x - p.x) > 125 || Math.abs(y - p.y) > 165) return;
      board.setPointerCapture(e.pointerId);
      const touch = e.pointerType === 'touch';
      drag = {
        x,
        y,
        start: { x, y },
        dx: 0,
        dy: 0,
        touch,
        cancel: touch,
        scale: board.getBoundingClientRect().width / 1200,
      };
      // Keep the practice desk still when its instructions shorten during a pull.
      msg.style.minHeight = msg.offsetHeight + 'px';
      if (touch) board.onpointermove(e);
    };
    board.onpointermove = (e) => {
      if (!drag || !e.isPrimary) return;
      const [x, y] = pos(e);
      const dx = drag.x - x,
        dy = drag.y - y;
      const gain = drag.touch ? touchPull(drag, dx, dy, drag.scale, MIN_PULL * 2) : 1;
      drag.dx = dx * gain;
      drag.dy = dy * gain;
      draw();
      msg.textContent = drag.cancel
        ? 'Release to cancel'
        : Math.min(100, Math.round(Math.hypot(drag.dx, drag.dy) / 2.8)) + '% strength';
    };
    board.onpointerup = (e) => {
      if (drag && e.isPrimary) {
        board.onpointermove(e);
        if (drag.cancel) return reset();
        fire(drag.dx / 2, drag.dy / 2);
      }
    };
    board.onpointercancel = reset;
    $('retry').onclick = reset;
    $('demo').onclick = () => {
      reset();
      fire(136, 0);
    };
    reset();
  }
}

export { initGuide };
