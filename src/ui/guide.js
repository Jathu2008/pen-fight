import { singlePlayer } from './setup.js';
import { drawCancelZone, touchPull } from './touch-flick.js';
import { sfx } from '../audio.js';
import { cutIn, sceneMs } from '../render/cinematic.js';
import { $, MIN_PULL, config, game, view } from '../runtime.js';
import { PEN_TYPES, traits, tips } from '../data/pens.js';
import { OPEN } from '../data/desks.js';
import { POWER_KEYS, POWER_META, passive } from '../data/powers.js';
import {allies,lastSide} from '../game/modes.js';
import { practice as startPractice } from '../game/practice.js';
import { createPen, types } from '../game/roster.js';
import { moving } from '../physics/body.js';
import { integrate, launch } from '../physics/motion.js';
import { castShadow } from '../render/pens.js';
import { displayPen, paintPenShowcase } from '../render/pen-showcase.js';
import { iconHTML } from './status.js';

function initGuide() {
  const dialog = $('academy'),
    body = $('ga-body'),
    next = $('advance'),
    back = $('prev');
  let step, model, power, animation;
  const advice = {
    phoenix:
      'Silence can stop your rebirth. After returning, keep the side of your barrel out of the firing line.',
    infinity:
      'Activate before a rival lines up a long shot. Ranged powers and point-blank hits can still get through.',
    rewind:
      'Use it after a rival takes the centre. Shields hold their ground. On a smaller desk, positions scale to fit.',
    puppet: 'Drag the angle slider, check the new arrow, then release. A relocation wastes the strings.',
    zero: 'Use a light flick. Even your own pen coasts until it leaves the field or collides.',
    reaper: 'A revival is a save. Pick two vulnerable rivals. Your prediction can pass through a shield.',
    exchange:
      'Steal nearby traits temporarily, with stronger benefits. Shields block theft. Your original trait stays with you.',
    erasure: 'Your trait gets 50% stronger. Rivals lose theirs for two rounds. Shields cannot stop this.',
    dimension: 'Three other pens must survive. Invisible pens count. You stop at the opposite edge.',
    pandora: 'Open early to see both options. Stored powers can be stolen.',
    berserker: 'Close the distance before you attack. Aim drift matters more on long shots.',
    polarity: 'Get between a cluster and the centre so the wave pushes them toward the edge.',
    anchor: 'Brace against incoming hits, but watch for Thunder Burst. It can still eliminate you.',
    hypnosis: 'Pick a pen that needs a precise escape. Only the cast is announced.',
    blackhole: 'Tap inside the highlighted region. Your pen stays put.',
    borrowed: 'Your extra move has Overdrive. You cannot be knocked out until this round ends.',
    roulette: 'Try this from a safe spot where even a weak flick can help.',
    silencer:
      'Choose two threats, or cast after one pick. You can even interrupt a charged guard or prevent revival.',
    freezer: 'Line up with a relocation, then flick twice. Falling off ends your sequence.',
    thunder:
      'Incoming hits trigger retaliation. When three or fewer pens remain, the same attacker must strike twice. Stay where rivals need to pass.',
    thunderburst: 'Wait for a cluster. Judge the distance by eye. A miss spends the power.',
    melter: 'Escape the lava before time runs out. Sleeping pens cannot dodge.',
    timeturner: 'Use short shots after revival. Aim can drift either way, even after Death Penalty ends.',
    shield: 'Watch your three charges. Memory Erasure and predictions bypass them.',
    invisible: 'This turn counts. Pick a safe return spot. Powers can still hit you after you return.',
    sleeper: 'Select any rival or sweep the nearby group. Sleeping pens can still be pushed.',
    telesoul:
      'Try Bind & pass. If you fall this round, you take the host’s spot. Their trait stays with them.',
    ringstealer: 'Sweep nearby pens or pick one. Shields block theft. Try stolen powers in the vault.',
    headstealer: 'Aim for a line of pens. The cap leaves the desk. The barrel stays in place.',
    collaboration: 'Arrange two pens for a chain hit. A shield can block forced repositioning.',
  };
  function leave() {
    sfx.stopPreview();
    cancelAnimationFrame(animation);
    if(dialog.open)dialog.close();
  }
  dialog.addEventListener('close',()=>{sfx.stopPreview();cancelAnimationFrame(animation);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open){sfx.stopPreview();cancelAnimationFrame(animation);}});
  const chapters = [
    'Try a flick',
    'Pick your pen',
    'Pick your power',
    'Check your reach',
    'Your first turn',
    'Round 1 and Round 2',
    'Win the match',
  ];
  $('learn').onclick = () => {
    if (dialog.open || game.paused || game.state.phase !== 'dice_roll' || game.state.dice) return;
    model = config.p1Pen;
    power = POWER_META[config.humanPowers[1]] ? config.humanPowers[1] : 'shield';
    step = 0;
    dialog.showModal();
    render();
  };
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
  function saveChoices() {
    config.p1Pen = model;
    config.humanPowers[1] = power;
    leave();
  }
  next.onclick = () => {
    if (step < chapters.length - 1) {
      step++;
      render();
      return;
    }
    saveChoices();
    singlePlayer();
  };
  function reach() {
    body.insertAdjacentHTML(
      'beforeend',
      `
      <p>Area powers reach out from both tips. Even a tiny touch counts. A pen in both circles gets hit once.</p>
      <svg id="range-demo" viewBox="0 0 380 240" role="img" aria-label="Two overlapping circles around your blue pen. Slide the red pen to test a hit.">
        <g fill="#70caff" fill-opacity=".18" stroke="#8ed7ff" stroke-width="2" stroke-dasharray="5 4">
          <circle cx="120" cy="120" r="100"/><circle cx="220" cy="120" r="100"/>
        </g>
        <rect x="120" y="115" width="100" height="10" rx="5" fill="#5aa9ff"/>
        <path d="M194 115v10m6-10v10" stroke="#fff" stroke-width="2"/>
        <g id="rival" transform="translate(338 0)"><rect x="-5" y="70" width="10" height="100" rx="5" fill="#ff876a"/>
        <path d="M-5 93H5m-10 5H5" stroke="#fff" stroke-width="2"/></g>
      </svg>
      <label class="range-control">Move the red pen<input id="reach" type="range" min="170" max="365" value="338"></label>
      <p role="status" id="in-range"></p>
      <p>This example uses one pen length. Each power sets its own range. Preview the range before casting. A targeted power stays unspent if no eligible target can be chosen. Some area casts can still be confirmed with no opponents in reach.</p>`,
    );
    body.insertAdjacentHTML('beforeend','<button id="target-demo" type="button">Confirm target</button><p id="target-receipt" role="status"></p>');
    const slider = $('reach');
    $('target-demo').onclick=()=>{$('target-receipt').textContent=Number(slider.value)>325?'Out of reach · Charge retained':'Eligible target · One confirmed hit';};
    slider.oninput = () => {
      const x = Number(slider.value);
      $('rival').setAttribute('transform', 'translate(' + x + ' 0)');
      $('in-range').textContent =
        x > 325
          ? 'Out of reach. Slide left.'
          : x === 325
            ? 'Just touching. That counts!'
            : x <= 225
              ? 'Both circles. Still one hit.'
              : 'In range. One hit.';
    };
    slider.oninput();
  }
  function quiz(lines, question, options, correct, answer) {
    body.insertAdjacentHTML(
      'beforeend',
      `
      <ul class="rules">${lines.map((line) => '<li>' + line + '</li>').join('')}</ul>
      <div class="rule-check"><h3>${question}</h3>
      <div role="group" aria-label="Choose an answer">${options.map((label) => '<button aria-pressed="false">' + label + '</button>').join('')}</div>
      <p id="answer" role="status"></p></div>`,
    );
    const choices = [...body.querySelectorAll('.rule-check button')];
    choices.forEach(
      (btn, i) =>
        (btn.onclick = () => {
          choices.forEach((b) => b.setAttribute('aria-pressed', String(btn === b)));
          $('answer').textContent = (i === correct ? 'Correct! ' : 'Almost. ') + answer;
        }),
    );
  }
  function render() {
    sfx.stopPreview();
    cancelAnimationFrame(animation);
    back.disabled = !step;
    $('progress').textContent = step + 1 + ' / ' + chapters.length;const track=$('guide-steps');track.setAttribute('aria-valuenow',String(step+1));track.setAttribute('aria-valuetext','Lesson '+(step+1)+' of '+chapters.length);track.replaceChildren(...chapters.map((_,i)=>{const e=document.createElement('span');e.dataset.done=String(i<=step);return e;}));
    next.textContent = ['Pens', 'Powers', 'Range', 'First turn', 'Rounds', 'Winning', 'Single Player →'][
      step
    ];
    body.innerHTML = '<h2 id="lesson" tabindex="-1">' + chapters[step] + '</h2>';
    if (step === 0) practice();
    else if (step === 3) reach();
    else if (step === 4)
      quiz(
        [
          'Choose the number of opponents. Turn order is shuffled.',
          'Tap a clear spot to place your pen. Twist with two fingers or use the rotation buttons. Confirm to lock it in.',
          'On your turn, flick or relocate. Moving to a new spot uses your turn.',
          'Pull from the middle for a straight shot. Pull near a tip for spin. Lower the slider for a softer flick.',
        ],
        'You just relocated. Can you flick too?',
        ['Yes', 'No'],
        1,
        'Relocating uses the whole move.',
      );
    else if (step === 5) {
      quiz(
        [
          'Round one is for positioning. Stay on the desk.',
          'Knock a rival off in round one and they return. You go out instead.',
          'From round two, knock rivals off to eliminate them. All powers and pen traits unlock now.',
          'Most powers have one use. Russian Roulette has two. Iron Shield can block three powers.',
          'Tap a player in the turn bar to check effects and turns left.',
        ],
        'You knock a rival off in round one. Who goes out?',
        ['You', 'The rival'],
        0,
        'Your rival returns. Save the big hits for round two.',
      );
      body.insertAdjacentHTML('beforeend','<div class="trial"><button id="round-one-demo">Try Round 1</button><button id="round-two-demo">Try Round 2</button></div><div id="round-demo-body"></div>');
      $('round-one-demo').onclick=()=>ruleDemo('round1');$('round-two-demo').onclick=()=>ruleDemo('round2');
    }
    else if (step === 6) {
      quiz(
        [
          'A pen can hang over the edge. It falls when it loses balance.',
          'At three survivors, the desk shrinks. Leave space around you.',
          'Be the last pen standing. If everyone falls together, the final hit wins.',
        ],
        'You land the last hit. Both pens fall. Who wins?',
        ['You', 'Neither'],
        0,
        'You delivered the last hit.',
      );
      body.insertAdjacentHTML('beforeend','<div class="trial"><button id="team-demo">Team play</button><button id="final-demo">Final hit</button></div><div id="round-demo-body"></div>');$('team-demo').onclick=()=>ruleDemo('team');$('final-demo').onclick=()=>ruleDemo('final');
      body.insertAdjacentHTML(
        'beforeend',
        '<button id="try-power">Practice ' + (POWER_META[power]?.name || 'a power') + '</button>',
      );
      $('try-power').onclick = () => {
        saveChoices();
        startPractice(POWER_META[power] ? power : 'freezer');
      };
    } else {
      const pens = step === 1;
      body.insertAdjacentHTML(
        'beforeend',
        '<p>' +
          (pens
            ? 'All pens have equal base stats. Each has a different trait. Pick one to try.'
            : 'Each player gets a different power. Tap an active power from round two. Automatic powers and pen traits also unlock in round two.') +
          '</p><div class="ga-cols"><div class="ga-info" aria-live="polite" id="detail"></div><div class="ga-menu" role="group" aria-label="Choices"></div></div>',
      );
      const menu = body.querySelector('.ga-menu');
      for (const k of pens ? ['normal', ...types.filter((t) => t !== 'normal')] : [...POWER_KEYS, 'random']) {
        const b = document.createElement('button'),
          m = POWER_META[k];
        b.dataset.key = k;
        b.innerHTML =
          (pens ? '' : iconHTML(k)) +
          (pens ? PEN_TYPES[k].name : m ? m.name : 'Random') +
          '<span>' +
          (pens ? traits[k][0] : !m ? 'Surprise me' : passive(k) ? 'Automatic' : 'Active') +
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
  function ruleDemo(kind){
    const node=$('round-demo-body');node.replaceChildren();
    const title=document.createElement('h3'),note=document.createElement('p'),action=document.createElement('button'),result=document.createElement('p');
    title.textContent=({round1:'Round 1 · positioning',round2:'Round 2 · powers unlocked',team:'Team Battle · shared abilities',final:'Final hit · simultaneous knockout'})[kind];
    note.textContent=kind==='team'?'Blue P1 and P2 are teammates. They can collide, but cannot eliminate each other. The team shares its power and passive charges.':kind==='final'?'Two remaining pens both fall after P1 lands the final hit.':kind==='round1'?'P1 strikes P2 off the desk before powers unlock.':'P1 strikes P2 off the desk after powers unlock.';
    action.type='button';action.textContent=kind==='team'?'Use team charge as P2':kind==='final'?'Resolve final hit':'Resolve knockout';result.setAttribute('role','status');
    const art=document.createElementNS('http://www.w3.org/2000/svg','svg');art.setAttribute('viewBox','0 0 300 120');art.setAttribute('aria-hidden','true');
    const pen=(x,y,color)=>{const r=document.createElementNS(art.namespaceURI,'rect');for(const [k,v] of Object.entries({x,y,width:55,height:10,rx:4,fill:color}))r.setAttribute(k,v);art.append(r);return r;};
    const desk=document.createElementNS(art.namespaceURI,'rect');for(const [k,v] of Object.entries({x:12,y:12,width:245,height:96,rx:5,fill:'#947653'}))desk.setAttribute(k,v);art.append(desk);
    const a=pen(40,44,'#6cb9ff'),b=pen(180,44,kind==='team'?'#6cb9ff':'#ff957b');
    const p={player:1,team:kind==='team'?1:null,eliminated:false},q={player:2,team:kind==='team'?1:null,eliminated:false};let charges=1;
    action.onclick=()=>{
      if(kind==='team'){if(!allies(p,q))return;charges=Math.max(0,charges-1);result.textContent='Shared charges: '+charges+' · Both teammates remain safe from friendly elimination.';}
      else if(kind==='round1'){a.setAttribute('x','260');b.setAttribute('x','180');result.textContent='P2 returns. P1 is eliminated by the Round 1 penalty.';}
      else if(kind==='round2'){b.setAttribute('x','260');result.textContent='P2 is eliminated. P1 remains. Powers and traits are unlocked.';}
      else{a.setAttribute('x','-60');b.setAttribute('x','260');p.eliminated=q.eliminated=true;result.textContent=lastSide([p,q])?'Both fell. P1 wins because P1 delivered the final blow.':'';}
      action.disabled=true;
    };
    node.append(title,note,art,action,result);
  }
  function showModel(el) {
    const spec = PEN_TYPES[model],
      [trait, desc] = traits[model];
    el.innerHTML =
      '<canvas width="660" height="112" id="sample" aria-hidden="true"></canvas><small>' +
      spec.name +
      ' · From round 2</small><h3>' +
      trait +
      '</h3><p>' +
      desc +
      '</p><p class="ga-tip">' +
      tips[model] +
      '</p>';
    const c = $('sample').getContext('2d');
    paintPenShowcase(c, {
      ...createPen(1, 0, 0, 0, true), spec, tier: config.looks[1]?.tier || 'standard',
    });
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
        erasure: 0.51,
        timeturner: 0.68,
        ringstealer: 0.7,
        roulette: 0.76,
        headstealer: 0.43,
        invisible: 0.39,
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
      '<p>Be the last pen on the desk. Pull back on your pen and let go. A longer pull hits harder.</p><canvas id="drill" aria-label="Practice desk. Pull left from your pen or use Try flick."></canvas><p id="feedback" role="status"></p><div class="trial"><button id="demo">Try flick</button><button id="retry">Reset</button></div>',
    );
    const board = $('drill'),
      c = board.getContext('2d'),
      msg = $('feedback');
    const { w, h } = OPEN;
    board.width = w;
    board.height = h;
    let world, p, q, drag, frames;
    function reset() {
      cancelAnimationFrame(animation);
      drag = null;
      frames = 0;
      p = createPen(1, w * 0.34, h / 2, Math.PI / 2, true);
      p.spec = PEN_TYPES[model];
      q = createPen(2, w * 0.68, h / 2, Math.PI / 2, true);
      world = { pens: [p, q], bounds: OPEN, contacts: new Set() };
      msg.style.minHeight = '';
      msg.textContent =
        'Pull left to hit your rival. On touch, lift inside the ring or tap with a second finger to cancel.';
      draw();
    }
    function draw() {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = '#ffffff12';
      c.lineWidth = 2;
      for (let x = 0; x <= w; x += 75) c.strokeRect(x, 0, 75, h);
      for (let y = 0; y <= h; y += 75) c.strokeRect(0, y, w, 75);
      for (const a of world.pens)
        if (!a.eliminated) {
          c.save();
          c.translate(a.x, a.y);
          c.fillStyle = a === p ? '#80c7ff' : '#ff8884';
          c.font = 'bold 40px system-ui';
          c.textAlign = 'center';
          c.fillText(a === p ? 'YOU' : 'RIVAL', 0, -119);
          c.save();
          c.rotate(a.angle);
          castShadow(c, a.spec.length, a.spec.width, a.angle);
          c.restore();
          displayPen(c, a, { yaw: a.angle, elevation: 90, small: true });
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
              : q.x > w * 0.68 + 10
                ? 'Contact! Try a stronger pull for a knockout.'
                : 'Try pulling straight left, then release.';
      }
      tick();
    }
    function pos(e) {
      const r = board.getBoundingClientRect();
      return [((e.clientX - r.left) * w) / r.width, ((e.clientY - r.top) * h) / r.height];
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
        scale: board.getBoundingClientRect().width / w,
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
