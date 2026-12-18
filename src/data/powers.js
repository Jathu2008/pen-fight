const POWER_META = {
  switcheroo: {
    icon: '⇄',
    name: 'Switcheroo',
    desc: 'Swap position and angle with one rival. This spends your move, even if blocked.',
  },
  silencer: {
    icon: '⊘',
    name: 'Silencer',
    desc: 'Disable one rival’s active powers for their next three turns. Traits and passive powers still work.',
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
    desc: 'Eliminate all opponents within 1.3 pen lengths.',
  },
  melter: {
    icon: '🌋',
    name: 'Melter',
    desc: 'Escape larger lava pools in 3 seconds. The caster gets two moves.',
  },
  timeturner: {
    icon: '⏳',
    name: 'Time Turner',
    desc: 'Passive • Revive near an edge. Spend your next turn recovering.',
  },
  shield: {
    icon: '🛡️',
    name: 'Iron Shield',
    desc: 'Passive • Block three powers. While charged, resist 27% of knockback and reflect 20% back.',
  },
  invisible: { icon: '👻', name: 'Invisible', desc: 'Leave for two turns. Returning uses your move.' },
  sleeper: { icon: '💤', name: 'Sleeper', desc: 'One or all within one pen length skip three turns.' },
  telesoul: {
    icon: '👁️',
    name: 'Telesoul',
    desc: 'Control at up to 50% force. Gain one block on success and optionally borrow a weaker active.',
  },
  ringstealer: {
    icon: '💍',
    name: 'Ring Stealer',
    desc: 'Pick one anywhere or sweep all pens touching your one-pen-length circle. A successful theft grants one extra move.',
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
  switcheroo: 'Swap with one nearby rival, spending the move',
  silencer: 'Silence one nearby rival for one turn',
  freezer: 'Two controlled flicks',
  thunder: 'Reactive until the next turn',
  invisible: 'Off the desk for one turn',
  melter: '54 mm pools, one flick',
  thunderburst: 'Half-radius burst',
  sleeper: 'One nearby pen skips one turn',
  headstealer: 'Remove one nearby cap for a smaller roll',
  collaboration: 'Move one pen up to 70 mm',
  ringstealer: 'Take one nearby unused active as a weaker copy',
  telesoul: 'Redirect one nearby pen at up to 40% power',
};
export { POWER_KEYS, POWER_META, echoText, passive, radial };
