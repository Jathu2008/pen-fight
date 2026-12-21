// Models share a single regulation chassis. Cap and clip artwork is cosmetic.
const chassis = Object.freeze({
  length: 145,
  width: 10,
  mass: 10,
  energy: 20,
  grip: 1,
  roll: 0.91,
  restitution: 0.5,
  inertiaFactor: 1.06,
  capFraction: 0.18,
  loss: 12,
});
// Stable IDs keep existing seat choices valid. The index also selects the artwork.
const PEN_TYPES = {},
  traits = {},
  tips = {};
const roster = [
  [
    'speed',
    'Velocity',
    'Launch',
    'Your first flick has 10% more force.',
    'Spend your opening flick on a position you can hold.',
  ],
  [
    'normal',
    'Origin',
    'Balance',
    'Take 5% less knockback from hits.',
    'A dependable choice for holding the centre.',
  ],
  [
    'heavy',
    'Titan',
    'Dead weight',
    'Take 15% less knockback when struck at rest.',
    'Let the table settle and invite a direct attack.',
  ],
  [
    'jotter',
    'Monarch',
    'Coronation',
    'After a knockout, your next unrestricted flick gains Overdrive (125%).',
    'Chain knockouts to keep your momentum.',
  ],
  [
    'safari',
    'Phantom',
    'Phase shift',
    'Shorten the first hostile timed status by one turn.',
    'A one-turn effect disappears entirely. Blocks preserve this trait.',
  ],
  [
    'glyde',
    'Eclipse',
    'Gyroscope',
    'Incoming hits cause 35% less spin.',
    'Present one end to a rival without losing as much of your angle.',
  ],
  [
    'white',
    'Aurora',
    'Afterglow',
    'After relocating, take 15% less knockback until your next turn.',
    'Reposition before you expect to be hit.',
  ],
  [
    'gold',
    'Ronin',
    'First cut',
    'Direct flick hits deliver 10% more knockback.',
    'Aim at the rival itself. Chain hits do not inherit the bonus.',
  ],
  [
    'mesh',
    'Vanguard',
    'Last stand',
    'Take 18% less knockback within 85 mm of an edge.',
    'The bonus follows the edge when the desk shrinks.',
  ],
  [
    'reynolds',
    'Mirage',
    'Feint',
    'Your first relocation grants Overdrive (125%) on your next unrestricted flick.',
    'Relocate early to line up the boosted shot.',
  ],
  [
    'ten',
    'Oracle',
    'Fine point',
    'Flicks below 50% cause 50% less off-centre spin.',
    'Use a gentle flick to preserve your heading.',
  ],
  [
    'silver',
    'Sovereign',
    'Endgame',
    'Take 15% less knockback with three or fewer survivors.',
    'Stay safe until the last three.',
  ],
  [
    'spectre',
    'Spectre',
    'Slipstream',
    'Flicks below 50% have 15% less drag until hit.',
    'Use light touches to cross open space.',
  ],
  [
    'requiem',
    'Requiem',
    'Encore',
    'Survive a hit at 25 mm per frame or faster to gain 15% on your next unrestricted flick.',
    'A hard impact can set up a counterattack.',
  ],
  [
    'akuru',
    'Legacy',
    'Heartwood',
    'When uncapped, retain half the usual loss of rolling resistance.',
    'Face the broad side toward a rival after losing your cap.',
  ],
  [
    'nova',
    'Nova',
    'Rekindle',
    'Your first turn under Penalty allows a 50% flick. Relocation stays locked.',
    'The second turn of Time Turner still has the 30% limit.',
  ],
];
roster.forEach(([id, name, trait, desc, tip], index) => {
  PEN_TYPES[id] = Object.freeze({ ...chassis, id, index, name, passive: name.toLowerCase() });
  traits[id] = [trait, desc];
  tips[id] = tip;
});
Object.freeze(PEN_TYPES);
export { chassis, PEN_TYPES, traits, tips };
