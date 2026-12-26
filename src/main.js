import {initDecorativeFX,endBoot,bootStage} from './ui/decorative-fx.js';
import {initKineticUI} from './ui/kinetic-ui.js';
import {initHomeMotion} from './ui/home-motion.js';
import {initInputPolish} from './ui/input-polish.js';
import {initPentemonHome} from './ui/pentemon-home.js';
import {initPresentationMotion} from './ui/expressive-motion.js';
import { initPractice } from './game/practice.js';
import { cover } from './render/cover.js';
import { redirect } from './physics/motion.js';
import { $, canvas, container, game, view } from './runtime.js';
import { sfx } from './audio.js';
import { surfaces } from './data/desks.js';
import { freeze, wake } from './game/loop.js';
import {trimGpuScene} from './render/gpu-scene.js';
import { bindSoul, finishTurn, startNewMatch } from './game/match.js';
import { commitEdit, movePreview, rotateTo, startEdit } from './game/placement.js';
import { cancelAction, usePower, resolveCast } from './game/powers.js';
import { endPlayback, film } from './game/replay.js';
import { active, living } from './game/roster.js';
import { dist } from './physics/body.js';
import { clamp } from './physics/geometry.js';
import { makeSurface } from './physics/terrain.js';
import { resizeCanvas,requestCameraElevation,syncCameraButton } from './render/viewport.js';
import { initCameraPreview } from './ui/camera-preview.js';
import { powerButton, showToast, updateHUD } from './ui/hud.js';
import { begin, cancelDrag, dragTo, finishDrag, selectable, toDesk } from './ui/input.js';
import { showDeskInfo } from './ui/lobby.js';
import { initSetup, option } from './ui/setup.js';
import {attachPicker,syncPicker} from './ui/choice-picker.js';

import { initControls } from './ui/controls.js';
import {initExpressiveRanges} from './ui/expressive-range.js';
import {initPerformance} from './ui/performance.js';
import { initPreferences } from './ui/preferences.js';
import { initAccount } from './ui/account.js';
import {initProgression} from './ui/progression.js';
initInputPolish();
bootStage(1,'Preparing controls');
initSetup();
initControls();
initPreferences();
initPractice();
bootStage(2,'Preparing interface');
cover();
initHomeMotion();
initDecorativeFX();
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
      button.matches('.testfx,#active-power-btn,#btn-roll-dice,#apply-place')
    )
      return;
    sfx.init();
    sfx.warmPowers([]);
    const cue=button.matches('#btn-cancel-action,#undo-place,#back-home,#setup-prev,[id$="-close"],[id$="-exit"]')?'ui-cancel':button.matches('#setup-next,#tutorial-next,[id$="-save"],[id$="-submit"]')?'ui-confirm':button.matches('[data-mode],[data-count],[data-setup-step],[aria-pressed],[role=tab]')?'ui-select':'ui';
    sfx.play(cue);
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
  if (!game.paused && (!game.network || game.network.canAct()) && game.state.phase === 'aim' && !game.state.controlledPlayer && !game.state.drag.active)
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
  if (e.isPrimary && (game.state.drag.active || game.state.edit?.pointer === e.pointerId)) dragTo(toDesk(e), e.pointerId);
});
canvas.addEventListener('pointerup', (e) => {
  if (game.state.edit?.pointer === e.pointerId) {
    movePreview(toDesk(e));
    delete game.state.edit.pointer;
    syncCameraButton();wake();
    return;
  }
  if (game.state.drag.id === e.pointerId) {
    dragTo(toDesk(e), e.pointerId);
    finishDrag();
  }
});
for (const ev of ['pointercancel', 'lostpointercapture'])
  canvas.addEventListener(ev, (e) => {
    if (game.state.edit?.pointer === e.pointerId) {delete game.state.edit.pointer;syncCameraButton();wake();}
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
    game.keyboard.x = clamp(game.keyboard.x + (view.vertical ? y/view.tilt : x), -140, view.DESK_W + 140);
    game.keyboard.y = clamp(game.keyboard.y + (view.vertical ? -x : y/view.tilt), -140, view.DESK_H + 140);
    dragTo(game.keyboard, 'keys');
  }
  wake();
});

for (const surface of surfaces) $('venue').add(option(surface.kind, surface.name));
attachPicker($('venue'),'Choose desk surface',k=>surfaces.find(s=>s.kind===k)?.name||'');
$('venue').onchange = (e) => {
  if (game.paused || game.state.phase !== 'dice_roll' || game.state.dice) return;
  game.state.surface = makeSurface(surfaces.find((s) => s.kind === e.target.value));
  showDeskInfo();syncPicker($('venue'));
  updateHUD();
  wake();
};
$('btn-replay').onclick = () => {
  if (!film.frames.length || film.playing || game.state.phase !== 'match_over') return;
  film.playing = true;
  $('practice-tools').inert = true;
  film.last = 0;
  film.elapsed = 0;
  $('overlay-result').classList.add('hidden');
  $('playback').hidden = false;
  document.querySelector('header').inert = true;
  $('stop-replay').focus({ preventScroll: true });
  wake();
};
$('stop-replay').onclick = () => endPlayback(true);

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
document.addEventListener('keydown', (e) => {
  if (film.playing) {
    if (e.key === 'Escape') endPlayback(true);
    return;
  }
  if ($('training').open || $('inspect').open || $('academy').open || game.paused) return;
  if (e.key === 'Escape') {
    if (
      game.state.phase === 'dice_roll' &&
      !game.state.dice &&
      !$('overlay-dice').classList.contains('hidden')
    )
      startNewMatch();
    else if (game.state.drag.active) cancelDrag();
    else cancelAction();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {freeze();trimGpuScene();}
  else {game.projectionDirty=true;wake();}
});
window.addEventListener('blur', cancelDrag);
let resizeFrame=0;const queueResize=()=>{if(resizeFrame)return;resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resizeCanvas();});};
window.addEventListener('resize',queueResize,{passive:true});
new ResizeObserver(queueResize).observe(container);
// The arena reserves a stable control area; phase changes do not reposition touch targets.
document.body.classList.toggle('reduced', view.reduced);
try{const saved=localStorage.getItem('pf.renderer');if(['2d','25d','25d-cpu'].includes(saved))view.renderer=saved;}catch{}
$('renderer').value=view.renderer;
$('renderer').onchange=e=>{
 view.cameraTransition=null;view.renderer=['25d','25d-cpu'].includes(e.target.value)?e.target.value:'2d';
 try{localStorage.setItem('pf.renderer',view.renderer);}catch{}
 resizeCanvas();
};
try{const angle=Number(localStorage.getItem('pf.elevation'));if([35,45,60,75,90].includes(angle))view.elevation=angle;if(localStorage.getItem('pf.lighting')==='classic')view.lighting='classic';}catch{}
$('camera-elevation').value=String(view.elevation);
$('camera-elevation').onchange=e=>{const n=Number(e.target.value);if(![35,45,60,75,90].includes(n))return;try{localStorage.setItem('pf.elevation',String(n));}catch{}requestCameraElevation(n);};
try{if(localStorage.getItem('pf.replayCamera')==='fixed')view.replayCamera='fixed';}catch{}
$('replay-camera').value=view.replayCamera;
$('replay-camera').onchange=e=>{view.replayCamera=e.target.value==='fixed'?'fixed':'cinematic';try{localStorage.setItem('pf.replayCamera',view.replayCamera);}catch{}};
$('scene-lighting').value=view.lighting;
$('scene-lighting').onchange=e=>{view.lighting=e.target.value==='classic'?'classic':'dynamic';try{localStorage.setItem('pf.lighting',view.lighting);}catch{}game.lastStatic='';wake();};
try{if(localStorage.getItem('pf.cinematics')==='arena')view.cinematics='arena';}catch{}
$('cinematics').value=view.cinematics;
$('cinematics').onchange=e=>{
 view.cinematics=e.target.value==='arena'?'arena':'hybrid';
 try{localStorage.setItem('pf.cinematics',view.cinematics);}catch{}
 wake();
};
bootStage(3,'Preparing arena and player profile');
startNewMatch();
initCameraPreview();
resizeCanvas();
initProgression();initKineticUI();initAccount();initExpressiveRanges();initPerformance();endBoot();initPentemonHome();initPresentationMotion();
// Optional feature modules load once, on demand. Account restoration stays eager.
// Invite links and saved room sessions retain automatic startup recovery.
function homeAvailable(){return document.body.classList.contains('lobby')&&!$('home').hidden&&!game.paused&&!document.querySelector('dialog[open]');}
function lazyFeature(button,load,ready,auto=false){
 let pending=null,opened=false;
 const launch=async(event)=>{
  if(opened||pending)return;
  button.setAttribute('aria-busy','true');
  button.dataset.loading='true';
  pending=load();
  try{const module=await pending;opened=true;button.removeEventListener('click',launch);const open=ready(module);if(event&&homeAvailable())open?.();}
  catch(error){console.error('Feature load failed',error);opened=false;button.addEventListener('click',launch);button.title='Unable to load this screen. Click to retry.';showToast('Unable to load this screen. Try again.');}
  finally{pending=null;button.removeAttribute('aria-busy');delete button.dataset.loading;}
 };
 button.addEventListener('click',launch);
 if(auto)void launch();
}
let training;
for(const entry of [$('learn'),$('first-lesson')]){
 entry.onclick=async()=>{
  entry.disabled=true;
  try{
   training??=import('./game/tutorial.js').then(module=>module.initTutorial());
   const open=await training;
   if(entry.getClientRects().length)open(entry);
  }catch(error){
   training=null;
   console.error('Tutorial unavailable',error);
   entry.textContent='Retry tutorial';
  }finally{entry.disabled=false;}
 };
}
lazyFeature($('rules-reference'),()=>import('./ui/guide.js'),module=>{module.initGuide();return $('rules-reference').onclick;});
const roomButton=$('private-rooms'),roomsOnline=/^https?:$/.test(location.protocol)&&location.hostname!=='jathu2008.github.io';
if(!roomsOnline){roomButton.disabled=true;roomButton.querySelector('small').textContent='Internet version only';}
else{
 let resume=false;for(const key of ['localStorage','sessionStorage'])try{resume=resume||!!window[key].getItem('pf.privateRoom.v1');}catch{}
 lazyFeature(roomButton,()=>import('./ui/private-rooms.js'),module=>module.initPrivateRooms(),resume||new URLSearchParams(location.search).has('room'));
}

// Both official deployments (and opt-in local tests) can warm versioned public assets.
if ((location.protocol==='https:'&&['pen-fight.myuranjathu.workers.dev','pentemon.myuranjathu.workers.dev'].includes(location.hostname))||
    (['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('asset-cache-test'))) {
  const version=document.querySelector('meta[name="pf-build"]')?.content;
  if(version&&navigator.serviceWorker){
    let lastWorker=null,lastUrls='';
    const warm=()=>{
      const worker=navigator.serviceWorker.controller;
      if(!worker||document.hidden)return;
      const returningSDK=document.querySelector('link[rel=preload][href*="/src/vendor/supabase-"]');const urls=[...(returningSDK?[returningSDK.href]:[]),...performance.getEntriesByType('resource').map(r=>r.name),...Array.from(document.querySelectorAll('link[href]'),l=>l.href),new URL('./src/ai/worker.js',document.baseURI).href,new URL('./src/network/prediction-worker.js',document.baseURI).href];
      const unique=[...new Set(urls)].filter(raw=>{try{const u=new URL(raw);return u.origin===location.origin&&/^\/(src|styles|assets)\//.test(u.pathname);}catch{return false;}}).sort(),stamp=unique.join('\n');
      if(worker===lastWorker&&stamp===lastUrls)return;lastWorker=worker;lastUrls=stamp;worker.postMessage({type:'warm-assets',version,urls:unique});
    };
    const start=()=>navigator.serviceWorker.register('./service-worker.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(warm).catch(()=>{});
    navigator.serviceWorker.addEventListener('controllerchange',warm);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)warm();});
    if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
  }
}
