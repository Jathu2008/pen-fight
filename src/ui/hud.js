import {symbol} from './symbols.js';
import {syncRange} from './expressive-range.js';
import {presentHUD,presentNotice,captureDockLayout,presentDockTransition} from './gameplay-presentation.js';
import { dimensionOpen } from '../physics/body.js';
import { flickLimit } from '../game/traits.js';
import { $, canvas, config, game } from '../runtime.js';
import { minds } from '../ai/strategy.js';
import { PLAYER_COLORS, colorNames } from '../data/players.js';
import { POWER_META, echoText, radial } from '../data/powers.js';
import { wake } from '../game/loop.js';
import { syncEdit } from '../game/placement.js';
import { options, usePower, inspectPower, previewPower, currentPowerPreview } from '../game/powers.js';
import { active, owner, survivors, tag } from '../game/roster.js';
import { iconHTML, rosterChip } from './status.js';

const powerButton = $('active-power-btn');
export function pushHudEvent(state,text){
  const events=state.hudEvents||(state.hudEvents=[]);
  if(events.at(-1)?.text!==String(text)||events.at(-1)?.round!==state.round)events.push({round:state.round,text:String(text)});
  if(events.length>40)events.splice(0,events.length-40);
}
function renderEventFeed(){
  const button=$('match-feed-open'), dialog=$('match-feed-dialog'),list=$('match-feed-list');
  if(!button||!dialog||!list)return;
  const events=game.state.hudEvents||[];
  const title='Details';if(button.textContent!==title)button.textContent=title;
  button.disabled=['dice_roll','placement','redirect','melter_escape','select_target','gravity_pick','collab_move','power_cinematic'].includes(game.state.phase);
  if(button.disabled&&dialog.open)dialog.close();
  button.onclick=()=>{if(!button.disabled){dialog.showModal();renderEventFeed();}};
  $('match-feed-close').onclick=()=>dialog.close();
  if(!dialog.open)return;
  const state = game.state;
  $('match-spec').textContent = [state.surface.name,state.surface.note,
    $('survivors').textContent+' remaining', $('dock-context').textContent,
    state.round===1?'If you knock a rival off in Round 1, you are eliminated.':''
  ].filter(Boolean).join(' · ');
  $('match-players').replaceChildren(...state.order.flatMap(id => {
    const chip=$('roster-bar').querySelector('[data-player="'+id+'"]');
    if (!chip) return [];
    const item=document.createElement('p');
    item.textContent=chip.title;
    return [item];
  }));
  list.replaceChildren(...(events.length?events.slice().reverse().map(e=>{
    const li=document.createElement('li'),round=document.createElement('small');
    round.textContent='R'+e.round+' · ';li.append(round,document.createTextNode(e.text));return li;
  }):[Object.assign(document.createElement('li'),{textContent:'No events yet.'})]));
}
function spellDetails(s,p){
  const holder=s.sourceSeat??p?.player,stolen=s.originKind||s.bankIndex>=0||p?.bank?.includes(s)||s.weak;
  const origin=s.originKind==='pandora'?'Pandora’s Box':s.originSeat!=null?tag(s.originSeat):stolen?'Stored power · original source unknown':'Assigned ability';
  const uses=!stolen&&s.key==='roulette'?Math.max(0,2-(game.state.pens.find(q=>q.player===holder)?.flips||0)):1;
  return [s.weak?'Weak variant':'Full strength',stolen?'Origin: '+origin:origin,p?.team!=null?'Held by '+tag(holder):'',uses+' use'+(uses===1?'':'s')].filter(Boolean).join(' · ');
}
function describePreview(spell,area=false){
  const v=inspectPower(spell,area);
  if(!v)return '';
  const range=v.field?'Two pen-end fields · radius '+Math.round(v.field.radius)+' mm':v.target==='point'?'Choose a point within the marked desk margin':v.target==='placement'?'Reposition eligible pens':v.target==='self'?'Self ability':'Board-wide range';
  if(!['one','choice','all','area'].includes(v.target))return range;
  const guarded=v.rows.filter(q=>q.guarded).length;
  return range+' · '+v.ids.length+' eligible'+(guarded?' · '+guarded+' shielded':'')+(!v.ids.length?' · No eligible opponents'+(v.area?' (self effects may still apply)':''):'');
}
function syncTargetChips(preview){
  for(const chip of $('roster-bar').children){
    const row=preview?.rows.find(q=>q.player===+chip.dataset.player),base=chip._baseTitle||chip.title;
    if(row&&['one','choice','all','area'].includes(preview.target)&&row.reason!=='Caster'){
      chip.dataset.target=row.eligible?(row.guarded?'guarded':'eligible'):'excluded';
      chip.title=base+' — '+row.reason;
    }else {delete chip.dataset.target;chip.title=base;}
    chip.setAttribute('aria-label',chip.title);
  }
}
function showPreview(spell,area=false){
  previewPower(spell,area);
  const node=$('ability-preview-info');
  node.hidden=!spell;
  node.textContent=spell?(POWER_META[spell.key]?.name||spell.key)+(area?' · Area':'')+' — '+describePreview(spell,area)+' · '+spellDetails(spell,owner()):'';
  $('ability-preview-toggle').setAttribute('aria-pressed',String(!!spell));
  syncTargetChips(spell?inspectPower(spell,area):null);
}
function attachPreview(b,spell,area=false){
  b.title=[b.title,spellDetails(spell,owner()),describePreview(spell,area)].filter(Boolean).join(' — ');
  b.onfocus=()=>showPreview(spell,area);
  b.onpointerenter=e=>{if(e.pointerType!=='touch')showPreview(spell,area);};
  b.onpointerleave=e=>{if(e.pointerType!=='touch'&&document.activeElement!==b)showPreview(null);};
  b.onblur=()=>showPreview(null);
}

function showToast(msg,icon) {
  pushHudEvent(game.state,msg);renderEventFeed();
  if (
    !game.state.toastUntil ||
    game.state.toastUntil - game.clock < 1500 ||
    game.state.toastUntil - game.clock > 1900
  )
    game.state.messages = [];
  game.state.messages.push(msg);
  game.state.messages = game.state.messages.slice(-2);
  game.state.toastUntil = game.clock + 1900;
  const toast = $('power-toast');
  toast.textContent = game.state.messages.join(' · ');
  if(icon)toast.prepend(symbol(icon));
  toast.dataset.kind=/\bout$/.test(msg)?'knockout':/^Round \d/.test(msg)?'round':'normal';
  toast.classList.remove('hidden');
  presentNotice(toast,toast.dataset.kind);
  layoutToast();
  wake();
}
function layoutToast() {
  $('power-toast').style.top = $('action-banner').offsetHeight + 10 + 'px';
}
function banner(text, cancel) {
  const message=$('action-banner-text');
  message.textContent=text;
  message.parentElement.querySelector('.pf-symbol')?.remove();
  if(/heat|Melter/.test(text))message.before(symbol('heat'));
  $('btn-cancel-action').classList.toggle('hidden', !cancel);
  $('action-banner').classList.remove('hidden');
  canvas.classList.add('targeting');
  layoutToast();
}
function hideBanner() {
  $('cast-one').hidden = true;
  $('action-banner').classList.add('hidden');
  canvas.classList.remove('targeting');
  layoutToast();
}
function updateBar() {
  const r = game.state.redirect;
  $('strings-control').hidden = !r;
  if (r) {
    $('puppeteer').textContent = tag(r.caster) + ' · Bend';
    $('bend').min = -r.max;
    $('bend').max = r.max;
    $('bend').value = r.angle;syncRange($('bend'));
    $('bend-value').value = r.angle + '°';
  }
  $('edit-box').hidden = !game.state.edit;
  $('power-dock').classList.toggle('is-pulling',!!game.state.drag?.aim);
  $('move-mode').hidden = !!game.state.edit || game.state.phase !== 'aim' || !owner() || !!owner()?.isCPU || !!(game.network && !game.network.canAct());
  $('move-pen').hidden =
    !!game.state.controlledPlayer ||
    !!owner()?.deathPenalty ||
    !!owner()?.rebirthDebuff ||
    !!owner()?.penalty ||
    !!owner()?.badLuck;
  $('bind-soul').hidden = !(
    game.state.canBind &&
    game.state.controlledPlayer &&
    game.state.phase === 'aim' &&
    !game.state.drag.active &&
    !owner()?.isCPU
  );
  const holding = !!active()?.infinity;
  $('flick-mode').textContent = holding ? 'Hold position' : 'Flick';
  $('flick-mode').setAttribute('aria-pressed', String(!holding));
  $('move-mode')
    .querySelectorAll('button')
    .forEach((b) => (b.disabled = game.state.drag.active || !!(game.network && !game.network.canAct())));
  if (game.state.edit) { syncEdit(); if (game.network && !game.network.canInput()) $('apply-place').disabled = true; }
  const p = owner(),
    spells = p?.isCPU ? [] : options(),
    s = spells[0],
    key = s?.key || p?.assignedPower,
    m = POWER_META[key];
  const panel = $('spell-panel');
  panel.replaceChildren();
  const aiming = p && !p.isCPU && game.state.phase === 'aim' && !game.state.drag.active && (!game.network || game.network.canAct());
  const label = (t) => {
    const n = document.createElement('strong');
    n.textContent = t;
    panel.append(n);
  };
  function button(title, fn) {
    const b = document.createElement('button');
    b.textContent = title;
    b.onclick = fn;
    panel.append(b);
    return b;
  }
  const vault = aiming && !game.state.controlledPlayer && (p.bank.length > 0 || p.team!=null&&spells.length>1) && !!s;
  function choices(spell) {
    const k = spell.key,
      meta = POWER_META[k];
    const area = !spell.weak && ['ringstealer', 'sleeper', 'headstealer'].includes(k);
    if (vault && spell.weak) {
      const b = button(meta.name + ' · Weak', () => usePower(spell));
      b.title = echoText[k];
      b.setAttribute('aria-label', b.textContent + ' · ' + echoText[k]+' · '+spellDetails(spell,p));
      b.dataset.powerKey=k;
      attachPreview(b,spell);
    } else if (vault) {
      const b=button(meta.name + (area ? ' · Pick 1' : ''), () => usePower(spell));
      b.dataset.powerKey=k;
      attachPreview(b,spell);
    }
    if (area) {
      const b=button((vault ? meta.name + ' · ' : '') + (k === 'ringstealer' ? 'Sweep all' : 'All nearby'), () => usePower(spell, true));
      attachPreview(b,spell,true);
    }
  }
  panel.classList.toggle('vault', !!vault);
  $('ability-row').classList.toggle(
    'dual',
    !!(aiming && s && !s.weak && radial.includes(key) && key !== 'thunderburst' && !vault),
  );
  panel.classList.toggle(
    'paired',
    !!(aiming && !vault && s && !s.weak && ['ringstealer', 'sleeper', 'headstealer'].includes(s.key)),
  );
  if (vault) {
    label(p.team!=null?'Team powers / '+spells.length:'Vault  /  '+p.bank.length);
    spells.forEach(choices);
  } else if (aiming && s) choices(s);
  const info =
    game.state.round === 1
      ? ''
      : p?.portals && !dimensionOpen(game.state, p) && !s
        ? 'Dimensional Collapse · Needs at least three other survivors.'
        : p?.silence
          ? 'Silenced. Powers and pen traits are suppressed.'
          : s?.weak
            ? echoText[key]
            : m?.desc;
  powerButton.disabled = !aiming || !s || !!vault;
  powerButton.dataset.availability=game.state.round<2?'locked':p?.silence?'silenced':vault?'vault':powerButton.disabled?'waiting':'ready';
  const icon=$('active-power-icon'), iconKey=game.state.round>=2&&key?key:'';
  if(icon.dataset.key!==iconKey){icon.dataset.key=iconKey;icon.innerHTML=iconKey?iconHTML(iconKey):'';}
  $('active-power-name').textContent =
    game.state.controlledPlayer && !s
      ? 'Flick only'
      : vault
        ? (p?.team!=null?'Team powers':'Stolen powers')
        : (s?.weak ? 'Weak · ' : '') +
          (m?.name || 'Power') +
          (aiming && s && !s.weak && ['sleeper', 'headstealer', 'ringstealer'].includes(key)
            ? ' · Pick one'
            : '');
  $('active-power-desc').textContent = vault
    ? ' — Choose above'
    : info && (!game.state.controlledPlayer || s)
      ? ' — ' + info
      : '';
  powerButton.title = info || '';
  if(aiming&&s&&!vault)attachPreview(powerButton,s);else {powerButton.onpointerenter=powerButton.onpointerleave=powerButton.onfocus=powerButton.onblur=null;}
  const previewBtn=$('ability-preview-toggle');
  previewBtn.hidden=!(aiming&&s);
  const previews=spells.flatMap(spell=>[ {spell,area:false},...(!spell.weak&&['ringstealer','sleeper','headstealer'].includes(spell.key)?[{spell,area:true}]:[])]);
  previewBtn.onclick=()=>{
    if(!previews.length)return;
    const previous=currentPowerPreview()?Number(previewBtn.dataset.index??-1):-1,index=previous+1;
    if(index>=previews.length){previewBtn.dataset.index='-1';showPreview(null);return;}
    previewBtn.dataset.index=String(index);showPreview(previews[index].spell,previews[index].area);
  };
  previewBtn.textContent=previews.length>1?'Preview / next':'Preview range';
  const targetPreview=currentPowerPreview();
  if(!targetPreview||game.state.phase!=='aim')$('ability-preview-info').hidden=true;
  previewBtn.setAttribute('aria-pressed',String(!!targetPreview&&game.state.phase==='aim'));
  syncTargetChips(targetPreview);
  if(aiming&&s&&!vault){const preview=inspectPower(s);if(preview&&['one','choice'].includes(preview.target)&&!preview.ids.length)powerButton.title+=' · No eligible target; power kept';}
  if (game.state.round < 2) {
    $('active-power-name').replaceChildren(symbol('lock'),'Powers unlock in Round 2');
    $('active-power-desc').textContent = '';
    powerButton.title = '';
  }
  else if (p?.used && !s && !game.state.controlledPlayer) $('active-power-name').textContent += ' · Spent';
  $('power-bar-label').textContent = !p
    ? ''
    : game.state.controlledPlayer
      ? 'Control ' +
        tag(active()?.player || game.state.controlledPlayer) +
        (game.state.limit < 1 ? ' · ' + Math.round(100 * game.state.limit) + '% max' : '')
      : game.state.round === 1
        ? ''
        : p.silence
          ? 'Silenced · ' + p.silence
          : p.deathPenalty || p.rebirthDebuff || p.penalty || p.badLuck
            ? (p.rebirthDebuff
                ? 'Rebirth Debuff · '
                : p.deathPenalty
                  ? 'Death Penalty · '
                  : p.badLuck
                    ? 'Short Straw-ed · '
                    : 'Penalty · ') +
              flickLimit(p) * 100 +
              '% max'
            : p.luckyBreak
              ? 'Lucky Break · ' + (1 + p.freezerShotsLeft) + ' moves · +30% mass'
              : p.paralyzed
                ? Math.round(flickLimit(p) * 100) + '% max · Paralyzed'
                : p.reborn || p.timeScar || p.dimensionVulnerable
                  ? Math.round(flickLimit(p) * 100) + '% max · recovery scar'
                  : p.freezeCount || p.enraged || p.overdrive || p.charged
                    ? (p.freezeCount ? { 3: 150, 2: 125, 1: 120 }[p.freezeCount] : p.enraged ? 150 : 125) +
                      '% · ' +
                      (1 + p.freezerShotsLeft) +
                      ' moves'
                    : p.thunderRounds && !p.silence
                      ? '30% max'
                      : p.assignedPower === 'roulette' && !p.used && !p.flipped
                        ? 2 - (p.flips || 0) + (p.flips ? ' flip left' : ' flips left')
                        : p.shieldRounds
                          ? 'Passive · ' + p.shieldRounds + ' blocks'
                          : p.portals
                            ? dimensionOpen(game.state, p)
                              ? 'Passive · ' + p.portals + ' crossing'
                              : 'Dimensional Collapse · unavailable'
                            : p.phoenix
                              ? 'Passive · Rebirth'
                              : p.timeTurner
                                ? 'Passive · ' + p.timeTurner + ' revive'
                                : game.state.round === 1
                                  ? 'Locked'
                                  : p.freezerShotsLeft
                                    ? 1 + p.freezerShotsLeft + ' moves'
                                    : s
                                      ? ''
                                      : 'Used';
  $('power-bar').hidden = game.state.phase !== 'aim' || vault || !!p?.isCPU || !!(game.network && !game.network.canAct());
  if (game.network && (!game.state.powered||game.state.powersEnabled===false)) { $('power-bar').hidden = true; powerButton.hidden = true; }
  else if (game.state.controlledPlayer && !s) powerButton.hidden = true;
  else powerButton.hidden = false;
}
function updateHUD() {
  const p = active(),
    id = p?.player;
  const phase = game.state.phase;
  const dock=$('power-dock'),previousDock=captureDockLayout(dock,phase);
  const canAct=!game.network||game.network.canAct();
  dock.dataset.mode=game.state.edit?'edit':phase==='redirect'&&game.state.redirect?'redirect':phase==='aim'&&!p?.isCPU&&canAct?'aim':'waiting';
  const heading=game.state.edit?(phase==='relocate'?'Relocate pen':'Position your pen'):dock.dataset.mode==='redirect'?'Redirect shot':dock.dataset.mode==='aim'?'Choose your move':'';
  if($('dock-title').textContent!==heading)$('dock-title').textContent=heading;
  const actor=owner();
  const context=[(game.state.edit?.p||p)?.spec?.name,phase==='aim'&&actor?(1+(actor.freezerShotsLeft||0))+' move'+(actor.freezerShotsLeft?'s':'')+' · '+Math.round(flickLimit(actor)*100)+'% max':null].filter(Boolean).join(' · ');
  if($('dock-context').textContent!==context)$('dock-context').textContent=context;
  const info = {
    dice_roll: 'Shuffle to begin',
    placement: 'Place ' + tag(game.state.placementPlayer),
    away: tag(game.state.turn) + ' off desk',
    relocate: 'Relocate ' + tag(id),
    returning: tag(id) + ' returns',
    moving: 'Pens in motion',
    redirect: game.network && !game.state.redirect ? 'Puppet Strings · Waiting for caster' : 'Puppet Strings · ' + tag(game.state.redirect?.caster) + ' chooses',
    match_over: 'Match complete',
    sleep: tag(game.state.turn) + ' asleep',
    ai_move: tag(game.state.turn) + ' relocating',
    ai_thinking: game.network && p && !p.remoteCPU ? (p.guestName || tag(game.state.turn)) + ' to move' : tag(game.state.turn) + ' thinking',
    ai_lineup: tag(game.state.turn) + ' lining up',
    melter_escape: 'Escape the lava',
    select_target: 'Choose a target',
    collab_move: 'Reposition pens',
    skip: 'Turn skipped',
    gravity_pick: 'Choose a gravity point',
    aim: game.state.controlledPlayer
      ? 'Controlling ' + tag(id)
      : tag(id) +
        (p?.rebirthDebuff
          ? ' · Rebirth Debuff 20%'
          : p?.deathPenalty
            ? ' · Death Penalty 20%'
            : p?.badLuck
              ? ' · Short Straw-ed · 50%'
              : p?.penalty
                ? ' · Penalty ' + flickLimit(p) * 100 + '%'
                : ' to move'),
  };
  for (const suffix of ['', '-sm']) {
    $('round-badge' + suffix).textContent =
      (suffix ? 'R' : 'Round ') + game.state.round;
    const status=$('turn-status' + suffix), next=phase==='power_cinematic'?'Power activating…':info[phase]||'Match in progress';
    if(status.textContent!==next)status.textContent=next;
  }
  canvas.tabIndex = ['dice_roll', 'match_over'].includes(phase) ? -1 : 0;
  const island=document.querySelector('.turn-island');
  island.dataset.state=phase==='aim'&&!p?.isCPU&&(!game.network||game.network.canAct())?'your-turn':phase==='moving'?'moving':phase==='placement'||phase==='relocate'||phase==='returning'?'position':'waiting';
  if(p?.colorPrimary)island.style.setProperty('--turn-color',p.colorPrimary);else island.style.removeProperty('--turn-color');
  presentHUD(game.state,island,dock);
  const board = game.state.compact ? 'Final desk' : 'Open desk';
  document.querySelector('.arena-hud').dataset.phase=phase;
  $('stage-name').textContent = board;
  $('survivors').textContent =
    (phase === 'placement' || phase === 'dice_roll' ? game.state.order.length : survivors().length) +
    ' / ' +
    game.state.order.length;
  $('practice-pass').disabled = phase !== 'aim' || !!game.state.controlledPlayer;
  document.body.classList.toggle('compact', !!game.state.compact);
  const bar = $('roster-bar');
  bar.dataset.count=String(game.state.order.length);
  for (const child of [...bar.children])
    if (!game.state.pens.some((q) => q.player === +child.dataset.player)) child.remove();
  const followKey=phase==='placement'||phase==='dice_roll'?'':String(id??'');
  const follow=bar._followState!==game.state||bar.dataset.follow!==followKey;
  bar._followState=game.state;
  bar.dataset.follow=followKey;
  let activePill;
  for (const q of game.state.pens) {
    let pill = bar.querySelector('[data-player="' + q.player + '"]');
    if (!pill) {
      pill = document.createElement('span');
      pill.dataset.player = q.player;
      bar.append(pill);
    }
    const turnIndex=(game.state.initiative || game.state.order).indexOf(q.player);
    pill.style.order=String(turnIndex);pill.dataset.order=String(turnIndex+1);
    pill.dataset.relation=q.eliminated?'out':q.player===game.state.turn?'owner':p?.team!=null&&q.team===p.team?'ally':'rival';
    rosterChip(pill, q);pill._baseTitle=pill.title;
    pill.classList.toggle('out', q.eliminated);
    pill.setAttribute(
      'aria-current',
      String(phase !== 'placement' && phase !== 'match_over' && q.player === id),
    );
    if(q.player===id) activePill=pill;
  }
  // All chip content and ordering must be committed before measuring overflow.
  if(follow && followKey && activePill){
    const rect=activePill.getBoundingClientRect(),parent=bar.getBoundingClientRect();
    if(rect.right>parent.right)bar.scrollLeft+=rect.right-parent.right+5;
    else if(rect.left<parent.left)bar.scrollLeft+=rect.left-parent.left-5;
  }
  if(!followKey&&follow)bar.scrollLeft=0;
  const style = game.state.practice || game.network ? null : minds.get(game.state.turn);
  $('hint-bar').textContent = [
    game.state.experiment ? 'Practice Lab · No XP' : game.state.practice ? 'You control every pen' : game.state.surface.name,
    (game.state.edit?.p||p)?.spec?.name,
    phase==='placement'?null:style?.name,
    phase === 'aim'
      ? p?.infinity
        ? 'Absolute Infinity · No flick'
        : p?.badLuck
          ? (p.rebirthDebuff
              ? 'Rebirth Debuff · '
              : p.deathPenalty
                ? 'Death Penalty · '
                : p.badLuck
                  ? 'Short Straw-ed · '
                  : 'Penalty · ') +
            flickLimit(p) * 100 +
            '% max'
          : p?.rebirthDebuff
            ? 'Rebirth Debuff · 20% max · ' + p.rebirthDebuff + ' left'
            : p?.deathPenalty
              ? 'Death Penalty · 20% max · ' + p.deathPenalty + ' left'
              : p?.penalty
                ? 'Penalty · ' + flickLimit(p) * 100 + '% max · ' + p.penalty + ' left'
                : 'Pull back to flick'
      : null,
  ]
    .filter(Boolean)
    .join('   ·   ');
  $('hint-bar').title = game.state.surface.note;
  $('power-dock').classList.toggle('placing', !!game.state.edit);
  $('power-dock').classList.toggle('hidden', ['dice_roll', 'match_over'].includes(phase));
  updateBar();
  renderEventFeed();
  presentDockTransition(dock,previousDock);
}
function humanSlots() {
  if (config.humanCount === 1) return 'Your turn is #' + (game.state.order.indexOf(1) + 1);
  return 'Follow your pen color';
}
function displayOrder(ids) {
  const row = $('dice-face');
  row.replaceChildren();
  ids.forEach((id, i) => {
    const cell = document.createElement('div');
    cell.style.setProperty('--ink', PLAYER_COLORS[id].accent);
    cell.textContent = tag(id);
    const small = document.createElement('small');
    small.textContent = game.state.mode?.startsWith('team-')?'Team '+Math.ceil(id/2)+' · '+colorNames[id]:colorNames[id];
    cell.append(small);
    row.append(cell);
  });
}

export { banner, displayOrder, hideBanner, humanSlots, powerButton, showToast, updateBar, updateHUD };
