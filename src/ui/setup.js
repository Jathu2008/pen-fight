import {CHEAT_CODES,applyCheat,activeCheats} from '../game/cheats.js';
import { $, config, game, lean, view } from '../runtime.js';
import { sfx } from '../audio.js';
import { PEN_TYPES, traits } from '../data/pens.js';
import { POWER_KEYS, POWER_META } from '../data/powers.js';
import { freeze, wake } from '../game/loop.js';
import { startNewMatch, roll } from '../game/match.js';
import { film } from '../game/replay.js';
import { createPen } from '../game/roster.js';
import {validCount} from '../game/modes.js';
import { previewMythic } from '../render/mythic.js';
import { castShadow, finishBarrel } from '../render/pens.js';
import { resizeCanvas, setTier } from '../render/viewport.js';
import { showDeskInfo } from './lobby.js';
import {localSkinUnlocked,signaturePower,selectLocalSignature,unrestrictedPowers} from './progression.js';
import {attachPicker,syncPicker} from './choice-picker.js';

const settings = $('settings'),
  sound = $('btn-sound');
const option = (value, text) => new Option(text, value);

function previewPen(model = config.p1Pen, tier = config.looks[1]?.tier || 'standard') {
  const spec = PEN_TYPES[model],
    p = { ...createPen(1, 0, 0, 0, true), spec, tier };
  const c = $('pen-preview').getContext('2d');
  for (const button of $('editions').children)
    button.setAttribute('aria-pressed', String(button.dataset.tier === p.tier));
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  previewMythic(c, p, () => {
    c.save();
    c.translate(660, 140);
    c.scale(8, 8);
    castShadow(c, spec.length, spec.width, 0);
    finishBarrel(p, spec.length, spec.width, c);
    c.restore();
  });
  $('pen-trait').textContent = traits[spec.id].join(' · ');
  const notice=$('pen-mastery-note');if(notice)notice.textContent=localSkinUnlocked(spec.id,p.tier)?'Local mastery: edition unlocked':'Preview only · '+(p.tier==='epic'?'5,000':'10,000')+' pen XP required for solo play';
  c.canvas.setAttribute('aria-label', spec.name + ' · ' + p.tier);
}
let roomSelection=null;
function setStep(step){const grid=$('solo-grid');grid.dataset.step=step;for(const b of $('setup-tabs').children)b.setAttribute('aria-pressed',String(b.dataset.setupStep===step));$('setup-next').hidden=step==='arena';$('setup-step-note').textContent=step==='rules'?'Choose the rules.':step==='pen'?'Choose your pen and starting power.':'Review your arena, then start.';}
function refreshPowerChoices(preferred=null){const powers=$('power-1');const mode=roomSelection?.mode||$('solo-mode').value,locked=roomSelection?(roomSelection.locked?roomSelection.signature:null):!unrestrictedPowers()?signaturePower():null;const chaos=mode==='chaos',value=preferred||powers.value||config.humanPowers[1]||'random';const available=chaos?['random']:locked?[locked]:['random',...POWER_KEYS.slice().sort((a,b)=>POWER_META[a].name.localeCompare(POWER_META[b].name))];powers.replaceChildren(...available.map(k=>option(k,k==='random'?'Random power':POWER_META[k].name)));powers.value=available.includes(value)?value:available[0];powers.disabled=chaos||!!locked;$('power-label').textContent=chaos?'Random allocation':locked?'Signature power · Locked':'Starting power';$('power-change-signature').hidden=!!roomSelection||!locked||chaos;syncPicker(powers);if(!roomSelection&& !chaos)config.humanPowers[1]=powers.value;describe(powers.value);}
function describe(key = config.humanPowers[1]) {
  $('power-note').textContent =
    (POWER_META[key]?.desc || ($('solo-mode').value==='chaos'?'A new random ability each round.':'Choose your starting power before the match.'))+( $('power-1').disabled&&key!=='random'?' · Your signature is locked.':'');
}
export function singlePlayer() {
  if (game.paused || game.state.dice) return;
  $('home').hidden = true;
  $('overlay-dice').classList.remove('hidden');
  $('overlay-dice').scrollTop = 0;setStep('rules');
  $('select-p1-pen').value = config.p1Pen;
  refreshPowerChoices(config.humanPowers[1]);syncPicker($('select-p1-pen'));
  $('difficulty').value = config.aiDifficulty;
  showDeskInfo();syncPicker($('venue'));
  previewPen();
  describe($('power-1').value);
  syncSetupCards();
  $('back-home').focus({ preventScroll: true });
}
function start() {
  if (game.paused || game.state.dice) return;
  // Commit the choices before dealing. Keep the previewed surface.
  config.mode=$('solo-mode').value;config.seatCount=Number($('solo-seats').value);
  if(config.mode!=='chaos'&&!game.state.practice){const locked=signaturePower();if(!locked){const chosen=$('power-1').value;if(chosen==='random'){setStep('pen');$('power-note').textContent='Choose your signature power before starting.';$('power-1-picker')?.focus();return;}if(!selectLocalSignature(chosen))return;config.humanPowers[1]=chosen;}else if(!unrestrictedPowers()){$('power-1').value=locked;config.humanPowers[1]=locked;}}
  if(!localSkinUnlocked(config.p1Pen,config.looks[1]?.tier||'standard')){config.looks[1]={tier:'standard'};previewPen();}
  startNewMatch(true);
  $('home').hidden = true;
  $('overlay-dice').classList.remove('hidden');
  $('overlay-dice').scrollTop = 0;
  roll();
}
function openSettings() {
  if (game.paused || film.playing) return;
  game.paused = true;
  freeze();
  const playing = game.state.phase !== 'dice_roll';
  $('exit-game').hidden = !playing;$('open-cheat-codes').hidden=playing||!!game.network;
  $('btn-close-setup').textContent = playing ? 'Resume' : 'Done';
  settings.showModal();
}
function closeSettings() {
  if (!settings.open) return;
  settings.close();
  game.paused = false;
  wake();
}
function save() {
  try {
    localStorage.setItem(
      'pf.play',
      JSON.stringify({ volume: sfx.volume, volumes:sfx.volumes, muted: sfx.muted, reduced: view.reduced, quality: view.quality }),
    );
  } catch {}
}
function syncSound() {
  if (sfx.output) sfx.output.gain.value = sfx.muted ? 0 : sfx.volume;
  sound.setAttribute('aria-pressed', String(sfx.muted));
  sound.setAttribute('aria-label', sfx.muted ? 'Unmute sound' : 'Mute sound');
  $('icon-sound-on').classList.toggle('hidden', sfx.muted);
  $('icon-sound-off').classList.toggle('hidden', !sfx.muted);
  $('effects-on').checked = !sfx.muted;
  $('volume').disabled = sfx.muted;
  $('volume').value = Math.round(sfx.volume * 100);
  $('level').value = $('volume').value + '%';
  for(const key of Object.keys(sfx.volumes)){const input=$('volume-'+key);input.value=Math.round(sfx.volumes[key]*100);input.disabled=sfx.muted;$('level-'+key).value=input.value+'%';}sfx.syncVolumes();
}
export function applyPlayPreferences(prefs = {}) {
  if (['auto', 'high', 'low'].includes(prefs.quality)) view.quality = prefs.quality;
  if (typeof prefs.reduced === 'boolean') view.reduced = prefs.reduced;
  if (typeof prefs.muted === 'boolean') sfx.muted = prefs.muted;
  if (Number.isFinite(prefs.volume) && prefs.volume >= 0 && prefs.volume <= 1) sfx.volume = prefs.volume;
  for(const key of Object.keys(sfx.volumes))if(Number.isFinite(prefs.volumes?.[key])&&prefs.volumes[key]>=0&&prefs.volumes[key]<=1)sfx.volumes[key]=prefs.volumes[key];
  $('quality').value = view.quality;
  setTier(view.quality === 'low' || (view.quality === 'auto' && lean));
  $('reduce').checked = view.reduced;
  syncSound();
  document.body.classList.toggle('reduced', view.reduced);
}
function initSettings() {
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem('pf.play')) || {}; } catch {}
  applyPlayPreferences(prefs);
  $('quality').onchange = (e) => {
    view.quality = e.target.value;
    setTier(view.quality === 'low' || (view.quality === 'auto' && lean));
    resizeCanvas();
    save();
  };
  $('reduce').onchange = (e) => {
    view.reduced = e.target.checked;
    document.body.classList.toggle('reduced', view.reduced);
    save();
  };
  $('volume').oninput = (e) => {
    sfx.volume = Number(e.target.value) / 100;
    syncSound();
    save();
  };
  for(const key of Object.keys(sfx.volumes))$('volume-'+key).oninput=e=>{sfx.volumes[key]=Number(e.target.value)/100;syncSound();save();};
  $('effects-on').onchange = sound.onclick = () => {
    sfx.muted = !sfx.muted;
    if (!sfx.muted) sfx.init();
    syncSound();
    save();
  };
  $('open-config').onclick = $('btn-setup').onclick = openSettings;
  $('btn-close-setup').onclick = closeSettings;
  settings.oncancel = (e) => {
    e.preventDefault();
    closeSettings();
  };
  const cheat=$('cheat-dialog');
  const allowed=()=>!game.network&&game.state?.phase==='dice_roll';
  function updateCheatLabel(){const codes=activeCheats();$('cheat-active').textContent=codes.length?'Active: '+codes.join(' · '):'Default experimentation';const label=$('practice').querySelector('.menu-copy small');if(label)label.textContent=codes.length?'Sandbox modifiers active · No XP':'10 pens · Easy CPU · No XP';}
  function applyCode(value){if(!allowed())return;const result=applyCheat(value);$('cheat-status').textContent=result?(result.code==='RESET'?'All modifiers cleared.':result.description+' · Applied for Experimentation.'):'Code not recognized. Check the spelling.';if(result)$('cheat-code').value='';updateCheatLabel();}
  const catalog=$('cheat-catalog');for(const entry of CHEAT_CODES){const b=document.createElement('button');b.type='button';const name=document.createElement('strong'),description=document.createElement('small');name.textContent=entry.code;description.textContent=entry.description;b.append(name,description);b.onclick=()=>applyCode(entry.code);catalog.append(b);}
  $('open-cheat-codes').onclick=()=>{if(!allowed())return;$('cheat-code').value='';$('cheat-status').textContent='Choose a code, then open Experimentation.';updateCheatLabel();cheat.showModal();};
  $('cheat-close').onclick=()=>cheat.close();$('cheat-reset').onclick=()=>applyCode('RESET');
  $('cheat-form').onsubmit=e=>{e.preventDefault();applyCode($('cheat-code').value);};
  cheat.addEventListener('keydown',e=>e.stopPropagation());
  $('exit-game').onclick = () => {
    closeSettings();
    if(game.network){game.network.leave();return;}
    startNewMatch();
  };
}
function choose(select,value){
  if(select.value===String(value))return;
  select.value=String(value);
  select.dispatchEvent(new Event('change',{bubbles:true}));
}
function syncSetupCards(){
  const mode=$('solo-mode').value,seat=$('solo-seats'),n=Number(seat.value),team=mode.startsWith('team-');
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===(team?'team-paired':mode)));
  $('team-order').hidden=!team;
  for(const b of document.querySelectorAll('[data-team-order]'))b.setAttribute('aria-pressed',String(b.dataset.teamOrder===mode));
  const allowed=[...seat.options].filter(o=>!o.disabled).map(o=>Number(o.value));
  $('seats-value').value=String(n);
  $('seats-minus').disabled=n<=allowed[0];$('seats-plus').disabled=n>=allowed.at(-1);
  const chips=$('seat-options'),key=allowed.join(',');
  if(chips.dataset.allowed!==key){chips.dataset.allowed=key;chips.replaceChildren(...allowed.map(value=>{const b=document.createElement('button');b.type='button';b.textContent=String(value);b.dataset.count=String(value);b.onclick=()=>choose(seat,value);return b;}));}
  for(const b of chips.children)b.setAttribute('aria-pressed',String(Number(b.dataset.count)===n));
  for(const b of document.querySelectorAll('[data-difficulty]'))b.setAttribute('aria-pressed',String(b.dataset.difficulty===$('difficulty').value));
  $('setup-summary').textContent=(team?'Team Battle':mode==='chaos'?'Chaos':'Battle Royale')+' · '+n+' players';
}
function initSetup() {
  initSettings();
  for(const b of $('setup-tabs').children)b.onclick=()=>setStep(b.dataset.setupStep);
  $('setup-next').onclick=()=>setStep($('solo-grid').dataset.step==='rules'?'pen':'arena');
  $('power-change-signature').onclick=()=>{$('progress-open').click();};
  $('progress-dialog').addEventListener('close',()=>{if(!roomSelection){refreshPowerChoices();}});
  const updateMode=()=>{const mode=$('solo-mode').value,select=$('solo-seats'),allowed=Array.from({length:11},(_,i)=>i+2).filter(n=>validCount(mode,n,true));for(const o of select.options)o.disabled=!allowed.includes(Number(o.value));if(!allowed.includes(Number(select.value)))select.value=String(allowed.at(-1));refreshPowerChoices();$('solo-mode-note').textContent=mode==='chaos'?'A fresh random power every round from Round 2.':mode.startsWith('team-')?'4–12 pens (six teams maximum). Your partner is a CPU.':'2–10 pens. Last pen standing.';syncSetupCards();};
  $('solo-mode').onchange=$('solo-seats').onchange=updateMode;updateMode();
  for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>choose($('solo-mode'),b.dataset.mode==='team-paired'&&$('solo-mode').value.startsWith('team-')?$('solo-mode').value:b.dataset.mode);
  for(const b of document.querySelectorAll('[data-team-order]'))b.onclick=()=>choose($('solo-mode'),b.dataset.teamOrder);
  for(const [id,delta] of [['seats-minus',-1],['seats-plus',1]])$(id).onclick=()=>{const s=$('solo-seats'),allowed=[...s.options].filter(o=>!o.disabled).map(o=>o.value);const next=allowed[allowed.indexOf(s.value)+delta];if(next)choose(s,next);};
  const pen = $('select-p1-pen');
  for (const spec of Object.values(PEN_TYPES)) pen.add(option(spec.id, spec.name));
  for(const [id,delta] of [['pen-prev',-1],['pen-next',1]])$(id).onclick=()=>{const i=(pen.selectedIndex+delta+pen.options.length)%pen.options.length;choose(pen,pen.options[i].value);};
  pen.onchange = () => {
    config.p1Pen = pen.value;
    previewPen();
    showDeskInfo();syncPicker(pen);syncPicker($('venue'));
  };
  for (const button of $('editions').children)
    button.onclick = () => {
      config.looks[1] = { tier: button.dataset.tier };
      previewPen();
      showDeskInfo();
    };
  const powers = $('power-1');
  for (const key of [...POWER_KEYS].sort((a, b) => POWER_META[a].name.localeCompare(POWER_META[b].name))) {
    $('practice-power').add(option(key, POWER_META[key].name));
  }
  powers.onchange = () => {
    const locked=signaturePower();if(locked&&!unrestrictedPowers()&&$('solo-mode').value!=='chaos')powers.value=locked;
    config.humanPowers[1] = powers.value;
    describe(powers.value);syncPicker(powers);
  };
  attachPicker(pen,'Choose your pen',k=>traits[k]?.join(' · ')||'');attachPicker(powers,'Choose starting power',k=>POWER_META[k]?.desc||'Random allocation');refreshPowerChoices();
  $('difficulty').onchange = (e) => {config.aiDifficulty=e.target.value;syncSetupCards();};
  for(const b of document.querySelectorAll('[data-difficulty]'))b.onclick=()=>choose($('difficulty'),b.dataset.difficulty);
  $('single').onclick = singlePlayer;
  $('back-home').onclick = $('btn-open-setup-from-result').onclick = () => startNewMatch();
  $('btn-roll-dice').onclick = start;
}
export { initSetup, option };

export function createRoomPenSelection(onChange=()=>{}){
  const pen=$('select-p1-pen'),power=$('power-1'),editions=[...$('editions').children],panel=pen.closest('.choices'),anchor=document.createComment('shared pen selection');
  let mounted=false,tier='standard',saved=null,last=null;
  const paint=()=>{previewPen(pen.value,tier);describe(power.value);syncPicker(pen);syncPicker(power);};
  return {
    mount(member,mode='classic'){
      if(!member)return;
      roomSelection={mode,locked:!!member.signatureLocked,signature:member.signaturePower};const key=[member.model,member.tier,member.power,mode,member.signatureLocked,member.signaturePower].join(':');
      if(!mounted){
        saved={parent:panel.parentNode,pen:pen.onchange,power:power.onchange,buttons:editions.map(b=>b.onclick),model:pen.value,powerValue:power.value,powerDisabled:power.disabled};
        panel.before(anchor);$('rooms-pen-selection').append(panel);mounted=true;last=null;
        refreshPowerChoices();
        pen.onchange=power.onchange=()=>{paint();onChange();};
        for(const b of editions)b.onclick=()=>{tier=b.dataset.tier;paint();onChange();};
      }
      if(last!==key){last=key;pen.value=member.model||'normal';refreshPowerChoices();if(!power.disabled)power.value=member.power||'random';tier=member.tier||'standard';paint();}
    },
    value(){return {model:pen.value,tier,power:power.value};},
    restore(){
      if(!mounted)return;
      anchor.replaceWith(panel);pen.onchange=saved.pen;power.onchange=saved.power;
      editions.forEach((b,i)=>b.onclick=saved.buttons[i]);
      pen.value=saved.model;roomSelection=null;refreshPowerChoices(saved.powerValue);mounted=false;last=null;saved=null;previewPen();describe(power.value);syncPicker(pen);syncPicker(power);
    }
  };
}
