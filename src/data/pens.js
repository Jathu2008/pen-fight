// Models share a single regulation chassis. Cap and clip artwork is cosmetic.
const chassis = {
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
};
const PEN_TYPES = {};
for (const [id, name, cap, rear, ink, shade] of [
  ['speed', 'Jetstream', 34],
  ['normal', 'True North', 40],
  ['heavy', 'Bulwark', 0, 12],
  ['jotter', 'Needlepoint', 0, 8],
  ['glyde', 'Gyro', 42],
  ['white', 'Frostline', 51, 0, '#fffbea', '#b3b5ac'],
  ['gold', 'Midas', 51, 0, '#e1bb56', '#826018'],
  ['silver', 'Quicksilver', 51, 0, '#d7dae1', '#696e7c'],
  ['akuru', 'Ironwood', 49],
  ['mesh', 'Night Tread', 0, 7],
  ['safari', 'Obsidian', 63.5],
  ['reynolds', 'Afterburn', 45],
  ['ten', 'Whisper', 50],
])
  PEN_TYPES[id] = { ...chassis, id, name, cap, rear, ink, shade };
// Model traits are physical modifiers. They never enter the power deck.
const traits = {
  speed: ['Slipstream', '6% less drag when sliding along the barrel.'],
  normal: ['Steady hand', 'Near-centre flicks generate 60% less spin.'],
  heavy: ['Rubber grip', 'Takes 4% less linear knockback on impact.'],
  jotter: ['Steel point', 'End-on strikes transfer 4% more impulse.'],
  glyde: ['Stabilizer', 'Spin slows an extra 2.5% every 1/60 second.'],
  white: ['Edge grip', '6% more braking within 85 mm of an edge.'],
  gold: ['Follow-through', 'Keeps more forward speed after a hit by reducing recoil 4%.'],
  silver: ['Mirror finish', '5% less braking on glass and laminate.'],
  akuru: ['Carved barrel', 'Twists 8% less when struck by another pen.'],
  mesh: ['Traction', '5% more braking when sliding sideways.'],
  safari: ['Flat sides', 'Takes 5% less knockback on broadside hits.'],
  reynolds: ['Second wind', '6% less drag at high speed, above 25 mm per frame at 60 Hz.'],
  ten: ['Fine touch', 'Flicks under 55% strength spin 40% less and brake 5% harder.'],
};

export { PEN_TYPES, traits };
