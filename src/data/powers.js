const POWER_META = {
  switcheroo: {
    icon: '⇄',
    name: 'Switcheroo',
    desc: 'Swap positions and angles, then take a move. A block ends your turn.',
  },
  silencer: {
    icon: '⊘',
    name: 'Silencer',
    desc: 'Mute up to two rivals’ powers for two rounds. Traits stay active. Shields block the cast.',
  },
  freezer: { icon: '❄️', name: 'Freezer', desc: 'Three moves with 125% flick force' },
  thunder: {
    icon: '⚡',
    name: 'Thunder Crush',
    desc: 'Two rounds of contact retaliation. Your flick impulse drops 54% while charged.',
  },
  thunderburst: {
    icon: '🌩️',
    name: 'Thunder Burst',
    desc: 'Eliminate all opponents near your pen.',
  },
  melter: {
    icon: '🌋',
    name: 'Melter',
    desc: 'Escape larger lava pools in 3 seconds. The caster gets two moves.',
  },
  timeturner: {
    icon: '⏳',
    name: 'Time Turner',
    desc: 'Revive once. Death Penalty limits your next two turns to 30% flicks and prevents relocation.',
  },
  shield: {
    icon: '🛡️',
    name: 'Iron Shield',
    desc: 'Passive • Block three powers. While charged, resist 27% of knockback and reflect 20% back.',
  },
  invisible: {
    icon: '👻',
    name: 'Invisible',
    desc: 'Leave for two turns. Place on return, then flick at up to 30%.',
  },
  sleeper: { icon: '💤', name: 'Sleeper', desc: 'One or all nearby skip three turns.' },
  telesoul: {
    icon: '👁️',
    name: 'Telesoul',
    desc: 'Control at up to 50% force. Gain one block on success and optionally borrow a weaker active.',
  },
  ringstealer: {
    icon: '💍',
    name: 'Ring Stealer',
    desc: 'Pick one anywhere or sweep all pens near you. A successful theft grants one extra move.',
  },
  headstealer: {
    icon: '🧢',
    name: 'Head Stealer',
    desc: 'Remove one cap anywhere or all nearby. Exposed barrels roll sideways.',
  },
  collaboration: {
    icon: '🤝',
    name: 'Collaboration',
    desc: 'Reposition two pens, gain one block and take two moves with 14% extra impulse.',
  },
};
const POWER_KEYS = Object.keys(POWER_META);
const passive = (k) => k === 'timeturner' || k === 'shield';
const radial = ['sleeper', 'thunderburst', 'ringstealer', 'headstealer'];
const echoText = {
  switcheroo: 'Swap with a nearby rival, then flick',
  silencer: 'Silence one nearby rival for one turn',
  freezer: 'Two controlled flicks',
  thunder: 'Reactive until the next turn',
  invisible: 'Leave for one turn, then return with a 30% flick',
  melter: 'Smaller pools, one flick',
  thunderburst: 'Smaller burst',
  sleeper: 'One nearby pen skips one turn',
  headstealer: 'Remove one nearby cap for a smaller roll',
  collaboration: 'Move one pen up to 70 mm',
  ringstealer: 'Take one nearby unused active as a weaker copy',
  telesoul: 'Redirect one nearby pen at up to 40% power',
};
export { POWER_KEYS, POWER_META, echoText, passive, radial };
