const POWER_META = {
  phoenix: {
    name: 'Phoenix Rebirth',
    desc: 'Once, return near the centre after a knockout. Lose your cap and take 25% more knockback for the rest of the match.',
  },
  infinity: {
    name: 'Absolute Infinity',
    desc: 'Hold or relocate without flicking. Incoming pens slow more as they approach you until your next turn.',
  },
  rewind: {
    name: 'Temporal Rewind',
    desc: 'Return surviving pens to their positions and angles at the start of the previous round. Keep eliminations, effects and spent powers.',
  },
  puppet: {
    name: 'Puppet Strings',
    desc: 'After a rival commits their next flick, bend it by up to 45° either way. Expires after their next turn.',
  },
  zero: {
    name: 'Zero Gravity',
    desc: 'Remove desk friction for every pen touching your field until your next turn. The field stays where you cast it.',
  },
  reaper: {
    name: 'Reaper’s Contract',
    desc: 'Predict the next rival out. A correct call gives two moves on your next playable turn. A miss gives two turns of Penalty.',
  },
  gates: {
    name: 'Eight Gates',
    desc: 'Take two consecutive flicks at up to 150% strength. Exhaustion skips your next turn.',
  },
  exchange: {
    name: 'Soul Exchange',
    desc: 'Swap your pen trait with one rival for the rest of the match. Any spent trait uses travel with it.',
  },
  erasure: {
    name: 'Memory Erasure',
    desc: 'Erase pen traits and clear current statuses from rivals within 1.5 pen lengths. Equipped powers, stored powers and lost caps stay as they are.',
  },
  dimension: {
    name: 'Dimension Break',
    desc: 'Once, a fall sends you through the opposite edge with momentum and spin intact. Penalty on your next turn.',
  },
  pandora: {
    name: 'Pandora’s Box',
    desc: 'Draw two different weakened active powers. Use each once from your Vault, now or later.',
  },
  berserker: {
    name: 'Berserker',
    desc: 'Enraged for this turn and the next. Gain 25% flick force and 15% knockback resistance. Aim can drift up to 11.5° either way.',
  },
  switcheroo: {
    name: 'Switcheroo',
    desc: 'Swap positions and angles. Your follow-up move has 125% Overdrive. A block ends your turn.',
  },
  silencer: {
    name: 'Silencer',
    desc: 'Suppress up to two rivals’ powers for two turns each. Traits stay active. Shields block independently.',
  },
  freezer: { name: 'Freezer', desc: 'Take three moves at 125%, 125% and 100%. Penalty next turn.' },
  thunder: {
    name: 'Thunder Crush',
    desc: 'For two rounds, eliminate incoming strikers, even from chain hits. Your own attacks cannot trigger it. Flicks cap at 30%.',
  },
  thunderburst: {
    name: 'Thunder Burst',
    desc: 'Knock out every rival within 1.8 pen lengths. Paralyzed until your next turn, you take 25% stronger direct hits.',
  },
  melter: {
    name: 'Melter',
    desc: 'Each lava pool has the radius of its target’s pen length. Rivals have 3 seconds to escape. Take two moves.',
  },
  timeturner: {
    name: 'Time Turner',
    desc: 'Revive once. Penalty limits your next two turns to 30% flicks with no relocation.',
  },
  shield: {
    name: 'Iron Shield',
    desc: 'Block three powers. While charged, resist 35% of knockback and reflect 25%.',
  },
  invisible: {
    name: 'Invisible',
    desc: 'Leave for two turns. Return placement ends your turn. Spirit Realm Protection halves hits until your next turn. Powers still work.',
  },
  sleeper: { name: 'Sleeper', desc: 'One or all rivals within a pen length skip three turns.' },
  telesoul: {
    name: 'Telesoul',
    desc: 'Control a pen within two pen lengths at up to 50% force, or bind instead. Both get Penalty next turn. No shield.',
  },
  ringstealer: {
    name: 'Ring Stealer',
    desc: 'Steal one power anywhere or sweep all nearby. Success grants an extra move and Penalty next turn.',
  },
  headstealer: {
    name: 'Head Stealer',
    desc: 'Remove one cap anywhere or all nearby. Exposed barrels roll sideways.',
  },
  collaboration: {
    name: 'Collaboration',
    desc: 'Reposition two pens. Take three moves with 125% Overdrive on the last. No shield.',
  },
  polarity: {
    name: 'Polarity',
    desc: 'Repel rivals within 1.5 pen lengths. Gain 10% hit resistance for the rest of the match.',
  },
  anchor: {
    name: 'Anchor',
    desc: 'Resist 85% of hits and hold the edge for two turns, including this one. You cannot act. Powers still work.',
  },
  hypnosis: {
    name: 'Hypnosis',
    desc: 'Secretly reverse a rival’s flicks for one turn. Relocation scatters them near the centre or a pen. Penalty next turn.',
  },
  blackhole: {
    name: 'Blackhole',
    desc: 'Pull everyone toward a point at least one pen length from every edge. Holding this power adds 15% mass.',
  },
  quickclaw: { name: 'Quick Claw', desc: 'Go first next round with 125% Overdrive for that turn.' },
  borrowed: { name: 'Borrowed Time', desc: 'Take one extra move now. Skip your next turn.' },
  roulette: {
    name: 'Russian Roulette',
    desc: 'Flip once per turn, twice per match. Heads gives three moves, tails gives one Penalty flick capped at 30%.',
  },
};
const POWER_KEYS = Object.keys(POWER_META);
const passive = (k) => k === 'phoenix' || k === 'dimension' || k === 'timeturner' || k === 'shield';
const radial = ['sleeper', 'thunderburst', 'ringstealer', 'headstealer'];
const echoText = {
  infinity: 'Weaker slowdown, no flick',
  rewind: 'Rewind only the controlled pen',
  puppet: 'Bend a nearby rival’s flick up to 20°',
  zero: 'Smaller frictionless field',
  reaper: 'Predict a nearby rival. A miss costs three Penalty turns',
  gates: 'One boosted flick, then exhaustion',
  exchange: 'Exchange traits with a nearby rival',
  erasure: 'Clear statuses only',
  pandora: 'Draw one weakened power',
  berserker: 'Enraged for this turn only',
  polarity: 'Smaller shove without resistance',
  anchor: 'Anchor for one turn',
  hypnosis: 'Reverse flicks only',
  blackhole: 'Weaker pull',
  quickclaw: 'First without Overdrive',
  borrowed: 'Two capped moves, then skip',
  roulette: 'Two moves or one Penalty flick',
  switcheroo: 'Swap with a nearby rival, then flick',
  silencer: 'Silence one nearby rival for one turn',
  freezer: 'Two controlled flicks',
  thunder: 'Reactive until the next turn',
  invisible: 'Leave for one turn and return protected',
  melter: 'Smaller pools, one flick',
  thunderburst: 'Smaller burst',
  sleeper: 'One nearby pen skips one turn',
  headstealer: 'Remove one nearby cap for a smaller roll',
  collaboration: 'Move one pen up to 70 mm',
  ringstealer: 'Take one nearby unused active as a weaker copy',
  telesoul: 'Redirect one nearby pen at up to 40% power',
};
export { POWER_KEYS, POWER_META, echoText, passive, radial };
