import {syncRange} from '../ui/expressive-range.js';
import { finale } from '../render/mythic.js';
import { $, game, view } from '../runtime.js';
import { wake } from './loop.js';

import { render } from '../render/scene.js';
import {interpolatePose,poseSnapshot,replayCamera} from '../render/motion-pose.js';

// One bounded clip of the current action, with no screenshots or second simulation.
const film = { frames: [], playing: false, load: 0, slow: 0, fast: 0 };
function resetFilm() {
  film.frames = [];

  film.slow = film.fast = film.load = 0;
}
function startClip() {
  film.frames = [];

  captureFrame();
}
function captureFrame(final = false) {
  if (!game.state.pens.length || film.playing) return;
  if (!final && view.economy && film.frames.length && game.clock - film.frames.at(-1).time < 31) return;
  const pens = game.state.pens.map((p) => ({ ...p,tip:p.tip?{...p.tip}:null,fall:p.fall?{...p.fall}:null, hitBy: null, bank: p.bank.slice() }));
  film.frames.push({
    pens,
    melter: game.state.melter,
    time: game.clock,
    casts: game.state.casts.map((e) => ({ ...e, to: e.to && { ...e.to } })),
    particles: view.economy ? [] : game.state.particles.map((e) => ({ ...e })),
    fxBolts: game.state.fxBolts.map((e) => ({ ...e })),
  });
  if (film.frames.length > 300) film.frames.shift();
}
function advanceFall(p) {
  p.fallProgress = Math.min(1, p.fallProgress + 1 / 32);
}
export function paintResultSummary(){
 const box=$('result-summary');if(!box)return;const state=game.state,live=state.pens.filter(p=>!p.eliminated);
 const values=[['Round',state.round],['Pens remaining',live.length+' / '+(state.order?.length||state.pens.length)]];
 if(state.winner?.spec?.name)values.push(['Winning pen',state.winner.spec.name]);
 const label=$('result-progression'),rank=!label?.hidden&&label?.textContent.match(/Rank:\s*(\d+|Draw)\b/);if(rank){values.push(['Your placement',rank[1]==='Draw'?'Draw':'#'+rank[1]]);document.getElementById('overlay-result').dataset.placement=rank[1]==='1'?'win':rank[1]==='Draw'?'draw':'defeat';}else delete document.getElementById('overlay-result').dataset.placement;
 const fragment=document.createDocumentFragment();for(const [label,value] of values){const item=document.createElement('div'),name=document.createElement('small'),number=document.createElement('strong');name.textContent=label;number.textContent=String(value);item.append(name,number);fragment.append(item);}box.replaceChildren(fragment);
}
function showResult() {
  $('overlay-result').classList.remove('hidden');
  paintResultSummary();finale(game.state.winner);
  $('btn-play-again').focus({ preventScroll: true });
}
function playFrame(t) {
  if (!film.playing) return;
  if(!film.paused)film.elapsed += film.last ? Math.min(60, t - film.last) : 0;
  film.last = t;
  const at = film.frames[0].time + film.elapsed;
  const progress=$('replay-progress'),duration=Math.max(1,film.frames.at(-1).time-film.frames[0].time);
  if(progress&&document.activeElement!==progress)progress.value=Math.min(100,100*film.elapsed/duration);syncRange(progress);
  const format=ms=>{const seconds=Math.floor(Math.max(0,ms)/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');};
  const time=$('replay-time'),label=format(Math.min(film.elapsed,duration))+' / '+format(duration);if(time&&time.textContent!==label)time.textContent=label;
  let index = 0;
  while (index + 1 < film.frames.length && film.frames[index + 1].time <= at) index++;
  const extra = Math.max(0, Math.floor((at - film.frames.at(-1).time) * 0.06));
  if (extra > 52) {
    endPlayback(true);
    return;
  }
  const f = film.frames[Math.min(index, film.frames.length - 1)];
  const live = game.state,
    now = game.clock;
  try {
    const next=film.frames[index+1],fraction=next&&!extra?Math.max(0,Math.min(1,(at-f.time)/Math.max(1,next.time-f.time))):0;
    const pens = f.pens.map((p) => {
      const q=next?.pens.find(q=>q.player===p.player);
      // Interpolate previous -> next without leaking future gameplay/status values.
      if(!q||!fraction||q.eliminated!==p.eliminated||q.invisibleTurns!==p.invisibleTurns||!!q.capless!==!!p.capless||!!q.tip!==!!p.tip||Math.hypot(q.x-p.x,q.y-p.y)>90)return {...p};
      const pose=interpolatePose(poseSnapshot(p),q,fraction);
      return {...p,x:pose.x,y:pose.y,angle:pose.angle,rollAngle:pose.rollAngle,fallProgress:pose.fallProgress,tip:pose.tip};
    });
    if (extra > 0 && !view.reduced)
      for (const p of pens)
        if (p.eliminated) for (let n = 0; n < extra && p.fallProgress < 1; n++) advanceFall(p);
    game.clock = f.time + (extra ? extra*1000/60 : next ? (next.time-f.time)*fraction : 0);
    game.state = {
      ...live,
      phase: 'replay',
      melter: f.melter,
      pens,
      casts: f.casts.filter((e) => game.clock - e.start < e.duration),
      fxBolts: extra > 12 ? [] : f.fxBolts,
      particles: extra ? [] : f.particles,
      drag: { active: false },
      plan: null,
      shift: null,
      edit: null,
    };

    const camera=view.renderer!=='2d'&&!view.reduced&&view.replayCamera==='cinematic'&&!view.economy;
    if(camera){
      const old={elevation:view.elevation,tilt:view.tilt,scale:view.scale,offsetX:view.offsetX,offsetY:view.offsetY};
      const progress=Math.max(0,Math.min(1,(at-film.frames[0].time)/Math.max(1,film.frames.at(-1).time-film.frames[0].time)));
      try{Object.assign(view,replayCamera(view,progress));render();}finally{Object.assign(view,old);}
    }else render();
  } finally {
    game.state = live;
    game.clock = now;
  }
  if(!film.paused)wake();
}
function endPlayback(show) {
  if (!film.playing) return;
  film.playing = false;film.paused=false;$('replay-pause').textContent='Pause';$('replay-pause').setAttribute('aria-pressed','false');
  $('practice-tools').inert = false;
  film.last = 0;
  game.lastFrame = null;
  game.accumulator = 0;
  $('playback').hidden = true;
  document.querySelector('header').inert = false;
  if (show) {
    showResult();
    wake();
  }
}
if(typeof document!=='undefined'&&$('replay-pause')){$('replay-pause').onclick=()=>{if(!film.playing)return;film.paused=!film.paused;film.last=0;$('replay-pause').textContent=film.paused?'Resume':'Pause';$('replay-pause').setAttribute('aria-pressed',String(film.paused));wake();};
$('replay-progress').oninput=e=>{if(!film.playing||!film.frames.length)return;film.elapsed=Number(e.target.value)/100*Math.max(0,film.frames.at(-1).time-film.frames[0].time);film.last=0;wake();};}
export { advanceFall, captureFrame, endPlayback, film, playFrame, resetFilm, showResult, startClip };
