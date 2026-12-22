const POWER_META = {
  phoenix: {
    name: 'Phoenix Rebirth',
    desc: 'Revive once near a random edge and lose your cap. Two turns of Rebirth Debuff: 20% flicks, no relocation, friction 0.05 when knocked, 50% more knockback. Then take 10% extra knockback permanently. Permanent 70% flick cap.',
  },
  infinity: {
    name: 'Absolute Infinity',
    desc: 'Hold or relocate without flicking. Incoming pens slow more as they approach you until your next turn.',
  },
  rewind: {
    name: 'Temporal Rewind',
    desc: 'Return surviving rivals to their positions and angles at the start of the previous round. Stay in place and take one extra move. Keep eliminations, effects and spent powers.',
  },
  puppet: {
    name: 'Puppet Strings',
    desc: 'Bend a rival’s committed flick by up to 45° either way. The redirected pen cannot be directly eliminated by its own redirected flick. Expires after its next turn.',
  },
  zero: {
    name: 'Zero Gravity',
    desc: 'Remove desk friction for every pen touching your field until your next turn. The field stays where you cast it.',
  },
  reaper: {
    name: 'Reaper’s Contract',
    desc: 'Predict two rivals, or the last one left. If either is one of the next two permanent eliminations, gain two 125% Overdrive moves next playable turn. Otherwise receive one Penalty turn.',
  },
  exchange: {
    name: 'Soul Stealer',
    desc: 'Steal nearby rival traits within 1.8 pen lengths through the next two full rounds. Retain yours and amplify stolen benefits by 50%.',
  },
  erasure: {
    name: 'Memory Erasure',
    desc: 'Suppress every rival’s intrinsic traits for two rounds. Keep and amplify your own trait by 50%. Shields do not block the effect.',
  },
  dimension: {
    name: 'Dimension Break',
    desc: 'Once, return stationary through the opposite edge, only if at least three other pens survive. Skip next turn. Permanently take 40% more knockback and cap flicks at 80%.',
  },
  pandora: {
    name: 'Pandora’s Box',
    desc: 'Draw two different weakened powers and gain Overdrive. Friction rises by 0.2 permanently. On a 0.1% roll, unleash Cataclysm and eliminate all rivals instead.',
  },
  berserker: {
    name: 'Berserker',
    desc: 'Enraged this turn and next: extra activation flick, 50% more flick force, 30% more outgoing direct knockback, 25% more incoming knockback, ±5° aim drift.',
  },
  silencer: {
    name: 'Silencer',
    desc: 'Suppress up to two rivals’ powers and traits for two turns each. Shields block independently.',
  },
  freezer: {
    name: 'Freezer',
    desc: 'Take three consecutive moves at 150%, 125% and 120% strength. Penalty next turn.',
  },
  thunder: {
    name: 'Thunder Crush',
    desc: 'For two rounds, eliminate incoming strikers, even from chain hits. With two or three pens remaining, each striker requires two separate hits. Your own attacks cannot trigger it. Flicks cap at 30%. Paralyzed until your next turn.',
  },
  thunderburst: {
    name: 'Thunder Burst',
    desc: 'Knock out every rival within 1.4 pen lengths. Paralyzed until your next turn: 20% stronger direct hits and 70% maximum flick strength.',
  },
  melter: {
    name: 'Melter',
    desc: 'Each lava pool has a radius of 0.8 times its target’s pen length. Rivals have 3 seconds to escape. Take two moves.',
  },
  timeturner: {
    name: 'Time Turner',
    desc: 'Revive once. Death Penalty for two turns: 20% flicks, no relocation. Permanently: friction 0.05 when knocked, 15% more knockback, 80% flick cap and random 5–10° aim error.',
  },
  shield: {
    name: 'Iron Shield',
    desc: 'Block three hostile powers. While charged, resist 20% of knockback without additional reflection. Each block spends one charge.',
  },
  invisible: {
    name: 'Invisible',
    desc: 'Leave for two turns. Return placement ends your turn. Spirit Realm Protection halves hits until your next turn. Powers still work.',
  },
  sleeper: {
    name: 'Sleeper',
    desc: 'Put one rival anywhere or all rivals within 1.2 pen lengths to sleep. They skip two turns and remain vulnerable.',
  },
  telesoul: {
    name: 'Telesoul',
    desc: 'Control any rival at up to 50%, then take your normal move. Alternatively bind and pass to take their place if eliminated that round. Penalty next turn. Copy an eligible unused active as a weakened Vault power, or gain a very weak passive echo.',
  },
  ringstealer: {
    name: 'Ring Stealer',
    desc: 'Steal one available power anywhere or sweep all available powers within 1.2 pen lengths. Store them in the Vault. Success grants one extra move and Penalty next turn.',
  },
  headstealer: {
    name: 'Head Stealer',
    desc: 'Remove one cap anywhere or all caps within 1.2 pen lengths. Uncapped pens stay in place, become lighter and shorter, and roll more easily.',
  },
  collaboration: {
    name: 'Collaboration',
    desc: 'Reposition two different pens. Take two moves with 125% Overdrive on the last.',
  },
  polarity: {
    name: 'Polarity',
    desc: 'Repel all opponents within 1.8 pen lengths. While equipped and unsilenced, resist 10% of knockback.',
  },
  anchor: {
    name: 'Anchor',
    desc: 'Resist 75% of hits and hold the edge for two turns. Cannot act during activation. Hostile powers still work.',
  },
  hypnosis: {
    name: 'Hypnosis',
    desc: 'Secretly reverse a rival’s flicks for one turn. Relocation scatters them near the centre or a pen. No caster Penalty.',
  },
  blackhole: {
    name: 'Blackhole',
    desc: 'Pull every other pen toward a point at least 0.8 pen lengths from every edge. Gain 40% mass while equipped and unsilenced.',
  },
  borrowed: {
    name: 'Borrowed Time',
    desc: 'Take one extra move at 125% Overdrive. You cannot be eliminated for the rest of this round. Skip your next turn.',
  },
  roulette: {
    name: 'Russian Roulette',
    desc: 'Flip once per turn, twice per match. Lucky Break: three 150% flicks and 30% extra mass for the turn. Short Straw-ed: one 50% flick, no relocation.',
  },
};
const POWER_KEYS = Object.keys(POWER_META);
const passive = (k) => k === 'phoenix' || k === 'dimension' || k === 'timeturner' || k === 'shield';
const radial = ['sleeper', 'thunderburst', 'ringstealer', 'headstealer'];
const echoText = {
  infinity: 'Weaker slowdown, no flick',
  rewind: 'Rewind one nearest rival; no extra move',
  puppet: 'Bend a nearby rival’s flick up to 20°',
  zero: 'Smaller frictionless field',
  reaper: 'Predict a nearby rival. A miss costs three Penalty turns',
  exchange: 'Steal nearby traits for one round without amplification',
  erasure: 'Suppress rivals’ intrinsic traits for one round',
  pandora: 'Draw one weakened power',
  berserker: 'Enraged for this turn only',
  polarity: 'Smaller shove without resistance',
  anchor: 'Anchor for one turn',
  hypnosis: 'Reverse flicks only',
  blackhole: 'Weaker pull',
  borrowed: 'Two capped moves, then skip',
  roulette: 'Two moves or one Short Straw-ed flick',
  silencer: 'Silence one nearby rival’s powers and trait for one turn',
  freezer: 'Two controlled flicks',
  thunder: 'Reactive until the next turn',
  invisible: 'Leave for one turn and return protected',
  melter: 'Smaller pools, one flick',
  thunderburst: 'Smaller burst',
  sleeper: 'One nearby pen skips one turn',
  headstealer: 'Remove one nearby cap without moving the pen',
  collaboration: 'Move one pen up to 70 mm',
  ringstealer: 'Take one nearby unused active as a weaker copy',
  telesoul: 'Redirect one nearby pen at up to 20% power',
};
export { POWER_KEYS, POWER_META, echoText, passive, radial };
