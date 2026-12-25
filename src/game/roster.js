import { definitions as D } from '../abilities/definitions.js';
import { config, game } from '../runtime.js';
import { PEN_TYPES } from '../data/pens.js';
import { PLAYER_COLORS } from '../data/players.js';
import { visible } from '../physics/body.js';
import {teamFor} from './modes.js';

function shuffle(count=8) {
  const ids = seats.slice(0,count);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}
function tag(id) {
  const rank = game.state.order.indexOf(id) + 1;
  if (game.network) return game.network.tag(id, rank);
  if(game.state.tutorial)return rank?'P'+rank+(id===game.state.tutorialSeat?' · You':''):'—';
  if (game.state.practice) return rank ? 'P' + rank : '—';
  return rank ? (id > config.humanCount ? 'CPU' : 'P') + rank : '—';
}
const seats = Object.keys(PLAYER_COLORS).map(Number);
const types = Object.keys(PEN_TYPES);
// Draw seven different opponents once, keeping previews and placement consistent.
function dealModels(count=8) {
  const chosen = seats.slice(0,count).map((id) =>
    id === 1
      ? config.p1Pen
      : id <= config.humanCount
        ? config.looks[id]?.model || (id === 2 ? 'speed' : types[id - 1])
        : null,
  );
  const pool = types.filter((key) => !chosen.includes(key));
  return chosen.map((id) => id || pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
}
const penForSeat = (id) => game.state.models[id - 1];
const survivors = () => game.state.pens.filter((p) => !p.eliminated);
const living = () => game.state.pens.filter(visible);
const byID = (id) => game.state.pens.find((p) => p.player === id && !p.eliminated);
const owner = () => byID(game.state.turn);
const active = () => byID(game.state.controlledPlayer || game.state.turn);
export function unlockPowers(p) {
  if (!p.powersLocked) return;
  p.powersLocked = false;
  p.spec = p.traitsDisabled ? {...PEN_TYPES[p.spec.id],passive:null} : PEN_TYPES[p.spec.id];
  p.flicked = false;
  const key = p.assignedPower;
  p.phoenix = +(key === 'phoenix');
  p.portals = +(key === 'dimension');
  p.timeTurner = key === 'timeturner' ? D.timeturner.uses : 0;
  p.shieldRounds = key === 'shield' ? D.shield.uses : 0;
  p.dense = key === 'blackhole';
  p.magnetic = key === 'polarity';
}
function createPen(player, x, y, angle, preview = false) {
  const color = PLAYER_COLORS[player],
    isCPU = !game.state.practice && player > config.humanCount;
  const key = penForSeat(player);
  const assignedPower = preview ? null : game.state.hand[player];
  const locked = !preview && game.state.round === 1;
  return {
    powersLocked: locked,
    team:teamFor(game.state.mode,player),
    player,
    isCPU,
    spec: locked ? { ...PEN_TYPES[key], passive: null } : PEN_TYPES[key],
    tier: isCPU ? game.state.editions?.[player - 1] || 'standard' : config.looks[player]?.tier || 'standard',
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    omega: 0,
    eliminated: false,
    fallProgress: 0,
    colorPrimary: color.primary,
    colorAccent: color.accent,
    colorDark: color.dark,
    freezerShotsLeft: 0,
    thunderRounds: 0,
    bank: [],
    phoenix: !locked && assignedPower === 'phoenix' ? 1 : 0,
    portals: !locked && assignedPower === 'dimension' ? 1 : 0,
    timeTurner: !locked && assignedPower === 'timeturner' ? D.timeturner.uses : 0,
    shieldRounds: !locked && assignedPower === 'shield' ? D.shield.uses : 0,
    invisibleTurns: 0,
    sleepRounds: 0,
    silence: 0,
    penalty: 0,
    dense: !locked && assignedPower === 'blackhole',
    magnetic: !locked && assignedPower === 'polarity',
    overdrive: false,
    capless: false,
    used: false,
    assignedPower,
  };
}

export { active, byID, createPen, dealModels, living, owner, seats, shuffle, survivors, tag, types };
