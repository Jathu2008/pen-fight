// Style, public description, survival weight, elimination weight, cast threshold, draft preferences.
export const profiles = [
  ['Aggressor', 'Chases knockouts even from exposed positions.', 0.55, 1.6, 24, 'freezer thunderburst gates'],
  ['Guardian', 'Covers allies and guards the centre.', 1.45, 0.82, 31, 'thunder shield infinity'],
  [
    'Calculist',
    'Values safe angles and predictable replies.',
    1.15,
    1,
    42,
    'switcheroo collaboration rewind',
  ],
  ['Avenger', 'Retaliates against recent attackers.', 0.9, 1.1, 32, 'thunder telesoul'],
  ['Opportunist', 'Picks off stunned or exposed rivals.', 0.9, 1.3, 37, 'melter headstealer reaper'],
  [
    'Diplomat',
    'Leaves peaceful rivals alone until threatened.',
    1.25,
    0.9,
    54,
    'silencer invisible exchange',
  ],
  ['Assassin', 'Isolates one target and finishes it.', 0.87, 1.4, 34, 'telesoul headstealer'],
  ['Conserver', 'Holds powers for a crisis or the final desk.', 1.1, 1, 85, 'freezer melter'],
  ['Gambler', 'Risks uncertain spins and crowded lanes.', 0.43, 1.5, 15, 'ringstealer switcheroo zero'],
  ['Trickster', 'Sets up indirect hits and unusual angles.', 0.93, 1, 22, 'switcheroo collaboration rewind'],
  ['Coward', 'Retreats from nearby enemies.', 2.1, 0.65, 30, 'invisible timeturner'],
  ['Kingmaker', 'Checks the knockout leader.', 1, 1, 38, 'sleeper silencer'],
  ['Survivor', 'Avoids exposure as the field shrinks.', 1.7, 0.94, 49, 'shield timeturner phoenix'],
  ['Manipulator', 'Denies the next dangerous turn.', 1, 1, 29, 'telesoul silencer puppet'],
  ['Specialist', 'Moves into position to exploit a power.', 1, 1, 14, 'sleeper thunderburst erasure'],
  ['Adaptive', 'Responds to changes in aggression and targeting.', 1.05, 1, 38, 'ringstealer thunder'],
];
export const favorites = Object.fromEntries(profiles.map(([name, , , , , keys]) => [name, keys.split(' ')]));
