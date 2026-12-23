const surfaces = [
  {
    name: 'Window-side glass desk',
    kind: 'rain',
    mu: 0.23,
    base: '#83a7bb',
    light: '#cddfe9',
  },
  {
    name: 'Night study desk',
    kind: 'night',
    mu: 0.22,
    base: '#344159',
    light: '#7985a0',
  },
  {
    name: 'Walnut office desk',
    kind: 'walnut',
    mu: 0.24,
    base: '#684235',
    light: '#aa7e62',
  },
  {
    name: 'Morning classroom desk',
    kind: 'classroom',
    mu: 0.235,
    base: '#d0a483',
    light: '#f5dbb9',
  },
  {
    name: 'Old classroom desk',
    kind: 'worn',
    mu: 0.25,
    base: '#bc907d',
    light: '#ebcdb5',
  },
  {
    name: 'Library oak table',
    kind: 'oak',
    mu: 0.24,
    base: '#c29978',
    light: '#f3dbbf',
  },
  {
    name: 'Cafeteria laminate',
    kind: 'formica',
    mu: 0.21,
    base: '#93b6aa',
    light: '#dce8d7',
  },
  {
    name: 'Glass study table',
    kind: 'glass',
    mu: 0.2,
    base: '#8eb4c0',
    light: '#d1e4ea',
  },
  {
    name: 'Exam hall desk',
    kind: 'exam',
    mu: 0.23,
    base: '#d1b291',
    light: '#f3e4c9',
  },
  {
    name: 'Art room cutting mat',
    kind: 'mat',
    mu: 0.26,
    base: '#75a398',
    light: '#aed0bd',
  },
  {
    name: 'Science lab bench',
    kind: 'lab',
    mu: 0.22,
    base: '#8794ae',
    light: '#c1cbd9',
  },
  {
    name: 'Courtyard picnic table',
    kind: 'planks',
    mu: 0.255,
    base: '#b08976',
    light: '#dec3a9',
  },
];
const OPEN = { w: 1600, h: 1000 }, FINAL = { w: 960, h: 600 };
// Shared by local and authoritative room simulation; preserve the 8:5 aspect ratio.
const arenaFor=n=>n>10?{w:1920,h:1200}:n>8?{w:1760,h:1100}:n<=4?{w:1440,h:900}:{...OPEN};
const surfaceMu=kind=>surfaces.find(s=>s.kind===kind)?.mu??0.23;
export { OPEN, FINAL, surfaces, arenaFor, surfaceMu };
