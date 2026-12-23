// A local, repeatable four-pen drill. Every turn uses the match engine.
// The selected pen can reach two targets. A third sits near the short edge.
import { $, canvas, config, game } from '../runtime.js';
import { POWER_KEYS } from '../data/powers.js';
import {arenaFor,surfaces} from '../data/desks.js';
import {makeSurface} from '../physics/terrain.js';
import {cheatSettings,activeCheats,experimentPlan} from './cheats.js';
import {center,view} from '../runtime.js';
import { beginTurn, finishTurn, startNewMatch } from './match.js';
import { recordRound } from '../abilities/rounds.js';
import { createPen, types } from './roster.js';
import { resizeCanvas } from '../render/viewport.js';
import { film } from './replay.js';
import { showToast } from '../ui/hud.js';
import { sfx } from '../audio.js';

export function practice(key) {
  if (game.paused || film.playing || !POWER_KEYS.includes(key)) return;
  const surface = game.state.surface;
  startNewMatch(false, true);
  sfx.init();
  const s = game.state;
  s.surface = surface;
  s.order = [1, 2, 3, 4];
  s.models = [config.p1Pen, ...types.filter((k) => k !== config.p1Pen).slice(0, 3)];
  const deck = [key, ...['polarity', 'freezer', 'sleeper', 'silencer'].filter((k) => k !== key)];
  s.hand = Object.fromEntries(s.order.map((id) => [id, deck[id - 1]]));
  s.turn = 1;
  s.remaining = new Set(s.order);
  const x = s.bounds.w / 2,
    y = s.bounds.h / 2;
  s.pens = [
    createPen(1, x - 90, y, Math.PI / 2),
    createPen(2, x + 37, y, Math.PI / 2),
    createPen(3, x - 65, y - 170, 0),
    createPen(4, x + 470, y + 120, Math.PI / 3),
  ];
  // Give Rewind a genuine, distinct set of opening poses to recall.
  const layout = s.pens.map(({ x, y, angle }) => ({ x, y, angle }));
  for (const [i, p] of s.pens.entries()) {
    p.x = x + (i % 2 ? 1 : -1) * 300;
    p.y = y + (i < 2 ? -1 : 1) * 170;
    p.angle = (i * Math.PI) / 4;
  }
  recordRound(s);
  s.pens.forEach((p, i) => Object.assign(p, layout[i]));
  s.round = 2;
  $('practice-power').value = key;
  resizeCanvas();
  beginTurn();
  const hints = {
    shield: 'Pass to P2. Use Polarity to test P1’s shield.',
    phoenix: 'Flick off the edge to test rebirth.',
    dimension: 'With three other pens surviving, flick off one edge to cross the desk.',
    timeturner: 'Flick off the edge to turn back time.',
    thunder: 'Activate, then pass and hit P1 with P2.',
    infinity: 'Activate, hold, then flick P2 toward P1.',
    zero: 'Cast, then try a gentle flick.',
    rewind: 'Rewind to restore the opening positions.',
  };
  showToast(hints[key] || 'Control all four pens · Pass to change turns');
  canvas.focus({ preventScroll: true });
}
export function experiment(key){
 if(game.network||game.paused||film.playing||!POWER_KEYS.includes(key))return;
 const plan=experimentPlan(key,config.p1Pen,types,POWER_KEYS,cheatSettings());
 const old=game.state?.experimentPriorDifficulty||config.aiDifficulty;
 startNewMatch(false,true);config.aiDifficulty=plan.difficulty;sfx.init();
 const s=game.state;s.experiment=true;s.sandboxCodes=activeCheats();s.experimentPriorDifficulty=old;
 s.bounds={...arenaFor(plan.ids.length)};view.DESK_W=s.bounds.w;view.DESK_H=s.bounds.h;center.x=s.bounds.w/2;center.y=s.bounds.h/2;
 if(plan.surface)s.surface=makeSurface(surfaces.find(d=>d.kind===plan.surface));
 s.order=plan.ids;s.models=plan.models;s.hand=plan.hand;s.turn=1;s.remaining=new Set(s.order);
 const cols=plan.ids.length/2;
 s.pens=s.order.map((id,i)=>{const p=createPen(id,center.x+(i%cols-(cols-1)/2)*250,center.y+(i<cols?-180:180),Math.PI/2);p.isCPU=!plan.manual&&id!==1;if(plan.tier)p.tier=plan.tier;return p;});
 recordRound(s);s.round=2;$('practice-power').value=key;resizeCanvas();beginTurn();
 showToast('Experimentation · '+s.pens.length+' pens · '+(plan.manual?'Hotseat':plan.difficulty==='expert'?'Hard CPU':'Easy CPU')+' · No XP');
 canvas.focus({preventScroll:true});
}
export function initPractice() {
  const choice = $('practice-power');
  $('practice').onclick = () =>
    experiment(POWER_KEYS.includes(config.humanPowers[1]) ? config.humanPowers[1] : 'freezer');
  choice.onchange = $('practice-reset').onclick = () => (game.state.experiment?experiment:practice)(choice.value);
  $('practice-pass').onclick = () => {
    const s = game.state;
    if (s.practice && !game.paused && s.phase === 'aim' && !s.drag.active && !s.controlledPlayer)
      finishTurn();
  };
  $('practice-exit').onclick = () => startNewMatch();
  $('btn-play-again').onclick = () => {
    if (game.network) return game.network.rematch();
    if (game.state.practice) return (game.state.experiment?experiment:practice)(choice.value);
    startNewMatch();
    $('single').click();
  };
}
