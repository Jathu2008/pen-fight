import { OPEN } from './data/desks.js';

const lean = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
const canvas = document.getElementById('game-canvas');

const container = document.getElementById('arena-container');

const config = {
  humanCount: 1, // 1 to 6
  aiDifficulty: 'medium',
  looks: {},
  p1Pen: 'normal',
  styles: {},
  humanPowers: {},
};

const $ = (id) => document.getElementById(id);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const MIN_PULL = 10,
  MAX_PULL = 140,
  DT = 1000 / 120;

const center = { x: OPEN.w / 2, y: OPEN.h / 2 };

const game = {
  state: null,
  clock: 0,
  lastFrame: null,
  accumulator: 0,
  frame: 0,
  paused: false,
  keyboard: null,
  hover: false,
  lastPaint: -Infinity,
  lastStatic: '',
};
const view = {
  ctx: canvas.getContext('2d'),
  DESK_W: OPEN.w,
  DESK_H: OPEN.h,
  scale: 1,
  offsetX: 0,
  vertical: false,
  offsetY: 0,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  camera: { x: 0, y: 0 },
  quality: 'auto',
  cinema: true,
  economy: lean,
  deskRatio: lean ? 1.5 : 2,
  pixelRatio: 1,
  cache: null,
  cacheRound: null,
};

export { $, DT, MAX_PULL, MIN_PULL, canvas, center, config, container, game, lean, pick, view };
