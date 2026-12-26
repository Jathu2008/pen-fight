import { FORMATION_COLORS } from './setup-formation.js';
import { flickLimit } from '../game/traits.js';
import { game, view, canvas } from '../runtime.js';
import { minds } from '../ai/strategy.js';
import { traits, PEN_TYPES } from '../data/pens.js';
import { POWER_META, passive } from '../data/powers.js';
import { tag } from '../game/roster.js';
import { dimensionOpen, massOf, lengthOf, visible } from '../physics/body.js';
import { inside } from '../physics/geometry.js';
import { screenPoint } from '../render/projection.js';
import { chooseLabelPosition } from './label-layout.js';
import { roundRect } from '../render/scene.js';
const labelWidths = new Map();

import { glyphs, iconHTML, symbol } from './icons.js';
function currentTrait(p) {
  if (game.network && !game.state.powered) return ['Physics-only', 'Powers and traits disabled for this room.'];
  if (p.traitsDisabled||game.network&&game.state.traitsEnabled===false) return ['Traits disabled','Disabled by the room host.'];
  if (p.silence) return ['Trait silenced', 'Returns when Silence ends.'];
  if (p.traitSuppression) return ['Trait suppressed', 'Returns when the suppression expires.'];
  if (p.powersLocked) return [traits[p.spec.id][0], 'Unlocks in round 2.'];
  const model = Object.values(PEN_TYPES).find((t) => t.passive === p.spec.passive);
  if (!model) return ['Trait erased', 'No pen trait remains.'];
  const [name, desc] = traits[model.id];
  const stolen = Object.entries(p.stolenTraits || {}).map(
    ([id, t]) => id + ' ×' + t.boost + ' until round ' + t.until,
  );
  return [
    model.id === p.spec.id ? name : model.name + ' · ' + name,
    desc + (stolen.length ? ' · Soul Stealer · ' + stolen.join(', ') : ''),
  ];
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
  if (p.afterglow) add('shield', '', 'Afterglow · 15% knockback resistance');
  if (p.encore) add('boost', '', 'Encore · next unrestricted flick 115%');
  if (
    (p.freezeCount || p.overdrive || p.charged) &&
    !p.penalty &&
    !p.badLuck &&
    !p.thunderRounds &&
    !p.paralyzed
  )
    add(
      'boost',
      '',
      'Overdrive · ' +
        (p.freezeCount ? { 3: 150, 2: 125, 1: 120 }[p.freezeCount] : p.enraged ? 150 : 125) +
        '% force',
    );
  if (p.sleepRounds) add('sleeper', p.sleepRounds, 'Asleep');
  if (p.thunderRounds && !p.silence) add('thunder', p.thunderRounds, 'Thunder Crush · 30% maximum · turns');
  if (p.shieldRounds) add('shield', p.shieldRounds, 'Blocks');
  if (p.penalty)
    add('penalty', p.penalty, 'Penalty · ' + flickLimit(p) * 100 + '% max, no relocation · turns');
  if (p.spirit) add('spirit', '', 'Spirit Realm Protection · 50% resistance until next turn');
  if (p.paralyzed)
    add(
      'paralyzed',
      '',
      'Paralyzed · 20% stronger direct hits, ' +
        (p.thunderRounds && !p.silence ? '30%' : '70%') +
        ' maximum flick until next turn',
    );
  if (p.anchored || p.anchorTail) add('anchor', p.anchored || '', 'Anchored · 75% resistance, edge locked');
  if (p.debt) add('borrowed', '', 'Next turn skipped');
  if (p.borrowedImmune === game.state.round) add('borrowed', '', 'Immune to elimination this round');
  if (p.magnetic && !p.silence) add('polarity', '', '10% hit resistance');
  if (p.dense && !p.silence) add('blackhole', '', '40% extra mass');
  if (p.host) add('telesoul', '', 'Bound until round end');
  if (p.pendingPenalty) add('penalty', p.pendingPenalty, 'Penalty starting next turn');
  if (p.erasureBoostUntil)
    add('erasure', p.erasureBoostUntil - game.state.round, 'Trait amplified by 50% · rounds');
  if (p.luckyBreak) add('lucky', '', 'Lucky Break · 150% force · 30% extra mass');
  if (p.pandoraGrip) add('pandora', '', 'Permanent +0.2 friction');
  if (p.echoShield) add('shield', 1, 'Faint soul shield · one block only');
  if (p.echoRescue)
    add(
      'telesoul',
      '',
      p.echoRescue === 'dimension' && !dimensionOpen(game.state, p)
        ? 'Dimensional Collapse · echo unavailable'
        : 'Faint soul rescue · 20% chance once',
    );
  if (p.badLuck) add('straw', '', 'Short Straw-ed · ' + flickLimit(p) * 100 + '% max');

  if (p.enraged)
    add(
      'berserker',
      p.enraged,
      'Enraged · +50% force, +30% outgoing / +25% incoming knockback, aim drift · turns',
    );
  if (p.portals && !p.silence)
    add(
      dimensionOpen(game.state, p) ? 'dimension' : 'collapse',
      dimensionOpen(game.state, p) ? p.portals : '',
      dimensionOpen(game.state, p)
        ? 'Dimension Break available'
        : 'Dimensional Collapse · requires three other surviving pens',
    );
  if (game.network && !game.state.powered) return a;
  if (p.powersLocked) add(p.assignedPower, '', 'Powers and traits locked until round 2');
  else if (p.traitSuppression)
    add('erasure', p.traitSuppression.until - game.state.round, 'Trait suppressed · rounds');
  else if (!p.spec.passive) add('erasure', '', 'Trait erased');
  else if (p.spec.passive !== PEN_TYPES[p.spec.id]?.passive) add('exchange', '', currentTrait(p)[0]);
  if (p.phoenix && !p.silence) add('phoenix', p.phoenix, 'Rebirth available');
  if (p.reborn && !p.rebirthDebuff) add('phoenix', '', 'Reborn · Uncapped · 70% max · +10% knockback');
  if (p.rebirthDebuff)
    add('rebirth', p.rebirthDebuff, 'Rebirth Debuff · 20% max · hit friction 0.05 · +50% knockback');
  if (p.stolenTraits && Object.keys(p.stolenTraits).length)
    add(
      'exchange',
      Object.keys(p.stolenTraits).length,
      'Stolen traits · ' + Object.keys(p.stolenTraits).join(', '),
    );
  if (p.deathPenalty) add('timeturner', p.deathPenalty, 'Death Penalty · 20% max · no relocation');
  if (p.timeScar)
    add(
      'timeturner',
      '',
      'Time scar · hit friction 0.05 · +15% knockback · 5–10° drift · ' +
        Math.round(flickLimit(p) * 100) +
        '% max',
    );
  if (p.dimensionVulnerable) add('dimension', '', 'Dimension fatigue · +40% knockback · 80% max');
  if (p.dimensionSkip) add('dimension', '', 'Next turn skipped');
  if (p.strings) add('puppet', '', 'Next flick controlled by ' + tag(p.strings.id) + ' until turn end');
  if (p.infinity) add('infinity', '', 'Approach slows until next turn');
  if (p.weightless) add('zero', '', 'Frictionless zone until next turn');
  if (p.contract) add('reaper', p.contract.remaining, 'Contract · eliminations left');
  if (p.reward) add('extra', 2, 'Contract won · moves next turn');
  if (p.timeTurner && !p.silence) add('timeturner', p.timeTurner, 'Revives');
  if (p.freezeCount) add('freezer',p.freezeCount,'Freezer · boosted moves remaining');
  if (p.freezerShotsLeft) add('extra', p.freezerShotsLeft + 1, 'Moves');

  if (p.capless) add('uncapped', '', 'Uncapped');
  if (p.bankCount ?? p.bank.length) add('ringstealer', p.bankCount ?? p.bank.length, 'Stored powers');
  return a;
}
// One display policy for the roster and canvas. The assigned ability is always
// first after unlocking, even if a different status effect or spent flag is present.
function powerBadges(p, state = game.state) {
  if (p.eliminated) return [{key:'out'}];
  if (state.round < 2) return [];
  const effects = conditions(p);
  if (state.powersEnabled === false || state.powered === false || !POWER_META[p.assignedPower]) return effects;
  const key = p.assignedPower;
  const matching = effects.find(v=>v.key===key && v.n) || effects.find(v=>v.key===key);
  const assigned = {key, n:matching?.n || '', spent:!!p.used, label:POWER_META[key].name + (p.used?' · Spent':'')};
  return [assigned,...effects.filter(v=>v.key!==key)];
}
function badgeMarkup(v) {
  const markup=iconHTML(v.key,v.n);
  return v.spent?markup.replace('class="mark"','class="mark power-spent"'):markup;
}
// Score several positions around each barrel in screen pixels, keeping
// chips clear of other labels and avoiding pen shafts on crowded boards.
const labels = [];

// Measure only on layout and visibility changes, never once per pen.
let controlBoxes;
function labelExclusions() {
  if (!controlBoxes) {
    const nodes = [...document.querySelectorAll('#camera-toggle,#power-dock,#action-banner,#ability-preview-info,#power-toast,#sandbox-controls,#tutorial-arena-ghost,#flick-meter,#touch-aim')];
    let dirty=true, boxes=[];
    const invalidate=()=>{dirty=true;};
    const resize=new ResizeObserver(invalidate);
    const changes=new MutationObserver(invalidate);
    resize.observe(canvas);
    for (const el of nodes) {
      resize.observe(el);
      changes.observe(el,{attributes:true,attributeFilter:['hidden','class','data-mode']});
    }
    controlBoxes=()=>{
      if (!dirty) return boxes;
      const origin=canvas.getBoundingClientRect();
      boxes=nodes.map(n=>n.getBoundingClientRect()).filter(r=>r.width&&r.height)
        .map(r=>({left:r.left-origin.left,right:r.right-origin.left,top:r.top-origin.top,bottom:r.bottom-origin.top}));
      dirty=false;
      return boxes;
    };
  }
  return controlBoxes();
}

function isMine(p) {
  const s=game.state;
  if(s.tutorial)return p.player===s.tutorialSeat;
  if(s.practice&&!s.experiment)return p.player===s.turn;
  return !p.isCPU;
}
function paintLabels(preview) {
  const w = (view.vertical ? view.DESK_H : view.DESK_W) * view.scale,
    h = (view.vertical ? view.DESK_W : view.DESK_H) * view.scale*view.tilt;
  const shown = [];
  const sceneW=view.sceneWidth||w,sceneH=view.sceneHeight||h;
  view.ctx.save();
  const d=view.pixelRatio;
  view.ctx.setTransform(d,0,0,d,d*view.offsetX,d*view.offsetY);
  view.ctx.font = 'bold 11px system-ui';
  view.ctx.textBaseline = 'middle';
  const points = labels.map((p) => {
    const {x,y}=screenPoint(view,p.x,p.y);
    const angle = p.angle + (view.vertical ? Math.PI / 2 : 0),
      len = lengthOf(p) * view.scale * 0.5;
    const dx=Math.cos(angle)*len,dy=Math.sin(angle)*len*view.tilt;
    return {p,x,y,dx,dy,left:x-Math.abs(dx),right:x+Math.abs(dx),top:y-Math.abs(dy),bottom:y+Math.abs(dy)};
  }).filter(b=>b.right+view.offsetX>=0&&b.left+view.offsetX<=sceneW&&b.bottom+view.offsetY>=0&&b.top+view.offsetY<=sceneH);
  const state=game.state,ctx=view.ctx,controls=labelExclusions();
  const acting=state.edit?.p?.player||state.controlledPlayer||state.turn;
  const priority=p=>p.player===acting?0:isMine(p)?1:2;
  points.sort((a,b)=>priority(a.p)-priority(b.p));
  const dialog=document.getElementById('inspect');
  const inspecting=Number(dialog?.open ? dialog.dataset.player : document.activeElement?.dataset?.player);
  for (const {p,x,y,dx,dy} of points) {
    const mine=isMine(p), color=FORMATION_COLORS[p.team-1]||p.colorPrimary;
    if(mine){
      const len=Math.hypot(dx,dy),radius=Math.max(4,p.spec.width*view.scale/2+2);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(Math.atan2(dy,dx));
      roundRect(ctx,-len-radius,-radius,2*(len+radius),2*radius,radius);
      ctx.lineWidth=3;ctx.strokeStyle='#13261cd9';ctx.stroke();
      ctx.lineWidth=1.6;ctx.strokeStyle='#ceffc0';ctx.stroke();
      ctx.restore();
    }
    const rank=state.order.indexOf(p.player)+1;
    const relevant=p.player===acting||inspecting===p.player||preview?.ids?.includes(p.player)||
      state.picks?.some(q=>q.player===p.player);
    const full=mine||relevant;
    const name=mine?'You':p.guestName||tag(p.player);
    const label=full?String(name).slice(0,14):String(rank);
    if(!labelWidths.has(label)){
      if(labelWidths.size>=128)labelWidths.clear();
      labelWidths.set(label,ctx.measureText(label).width);
    }
    const width=full?Math.ceil(labelWidths.get(label))+14:18;
    const best=chooseLabelPosition(x,y,dx,dy,width,w,h,view.offsetX,sceneW,shown,points,view.offsetY,sceneH,controls);
    // Do not float a name far from its own pen or draw over another barrel.
    if(best.score>=100 || Math.hypot(best.l+width/2-x,best.cy-y)>width/2+28)continue;
    shown.push(best);
    ctx.save();
    ctx.translate(best.l,best.cy);
    if(state.drag?.aim&&!relevant&&!mine)ctx.globalAlpha*=.24;
    roundRect(ctx,0,-8,width,16,8);
    ctx.fillStyle='#131c19df';ctx.fill();
    ctx.lineWidth=1.6;ctx.strokeStyle=color;ctx.stroke();
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(label,width/2,.4);
    ctx.restore();
  }
  view.ctx.restore();
}
function rosterChip(el, p) {
  const e = conditions(p),
    meta = POWER_META[p.assignedPower] || { name: 'No power', desc: 'Physics-only match.' },
    style = game.state.practice || game.network ? null : minds.get(p.player);
  const badges = powerBadges(p);
  const shown=badges.slice(0,1);
  const icon=shown.map(v=>'<span class="hud-status-item" title="'+String((v.label||v.key)+(v.n?' · '+v.n:'')).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))+'">'+badgeMarkup(v)+'</span>').join('')+(badges.length>shown.length?'<small class="hud-status-more">+'+(badges.length-shown.length)+'</small>':'');
  const html =
    '<b class="who"><i style="background:' +
    (FORMATION_COLORS[p.team - 1] || p.colorPrimary) +
    '"></i>' +
    tag(p.player) +
    '</b>' + (icon ? '<b class="badges">' + icon + '</b>' : '');
  if (p.team!=null) {el.dataset.team=String(p.team);el.style.setProperty('--team',FORMATION_COLORS[p.team-1]);}
  else {delete el.dataset.team;el.style.removeProperty('--team');}
  if (el._markup !== html) {
    el.innerHTML = html;
    el._markup = html;
    if(el.isConnected&&!document.hidden&&!document.body.classList.contains('reduced')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.motionSpeed!=='instant'){for(const badge of el.querySelectorAll('.hud-status-item'))badge.animate?.([{opacity:.55,scale:.85},{opacity:1,scale:1}],{duration:180,easing:'ease-out'});}
  }
  if(game.network&&p.guestName){
    const who=el.querySelector('.who');
    if(who?.lastChild)who.lastChild.textContent=tag(p.player);
  }
  if(p.team!=null){const who=el.querySelector('.who');if(who?.lastChild){const txt=who.lastChild.textContent;if(!txt.startsWith('T'+p.team+' · '))who.lastChild.textContent='T'+p.team+' · '+txt;}}
  const text = [
    p.team!=null?'Team '+p.team:'',
    tag(p.player),
    p.guestName,
    style?.name,
    p.spec.name,
    meta.name + (p.used ? ' (used)' : ''),
    p.eliminated ? 'Out' : '',

    ...e.map((v) => v.label + ' ' + v.n),
  ]
    .filter(Boolean)
    .join(' · ');
  el.title = text + ' — ' + meta.desc + ' ' + currentTrait(p).join(' · ');
  el.setAttribute('aria-label', el.title);
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.onclick = () => {
    const dialog = document.getElementById('inspect');
    if (dialog.open) return;
    const state = game.state, player = p.player;
    const refresh = () => {
      if (game.state !== state || state.phase === 'match_over') {
        dialog.close();
        return;
      }
      const p=state.pens.find(q=>q.player===player);
      if(!p){dialog.close();return;}
      const meta=POWER_META[p.assignedPower]||{name:'No power',desc:'Physics-only match.'};
      const style=state.practice||game.network?null:minds.get(player);
      const rows = document.getElementById('readout');
      document.getElementById('inspect-title').textContent =
        tag(p.player) + ' · ' + p.spec.name + ' · ' + (p.tier || 'standard');
      const details = [
        [
          style?.name || (p.remoteCPU ? 'CPU' : p.guestName || 'Human'),
          massOf(p).toFixed(1) +
            ' g · ' +
            lengthOf(p) +
            ' × ' +
            p.spec.width +
            ' mm · ' +
            (p.capless ? 'Uncapped' : 'Intact'),
        ],
        currentTrait(p),
        [meta.name + (p.used ? ' · Spent' : state.round === 1 ? ' · Locked' : ''), meta.desc],
        [
          'Current effects',
          conditions(p)
            .map(
              ({ key, label, n }) =>
                label +
                (n ? ' · ' + n : '') +
                (key === 'silencer'
                  ? ' turns'
                  : ['sleeper', 'invisible'].includes(key)
                    ? ' turns'
                    : key === 'melter' && label === 'Lava' && Number.isFinite(state.melter?.end)
                      ? ' · ' + Math.max(0, (state.melter.end - game.clock) / 1000).toFixed(1) + ' s'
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
    dialog.dataset.player=String(player);
    dialog.showModal();
    const timer = setInterval(refresh, 150);
    dialog.addEventListener('close',()=>clearInterval(timer),{once:true});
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

export { glyphs, iconHTML, labels, paintLabels, powerBadges, rosterChip, symbol };
