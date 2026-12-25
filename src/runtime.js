import { OPEN } from './data/desks.js';

const lean =
  (globalThis.navigator?.deviceMemory || 8) <= 4 || (globalThis.navigator?.hardwareConcurrency || 8) <= 4;
const canvas = globalThis.document?.getElementById('game-canvas');

const container = globalThis.document?.getElementById('arena-container');

const config = {
  mode:'classic',seatCount:8,
  humanCount: 1, // one human and seven CPUs in Single Player
  aiDifficulty: 'expert',
  looks: {},
  p1Pen: 'normal',
  styles: {},
  humanPowers: {},
};

const $ = (id) => globalThis.document?.getElementById(id);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const MIN_PULL = 1.4,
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
  ctx: canvas?.getContext('2d'),
  DESK_W: OPEN.w,
  DESK_H: OPEN.h,
  scale: 1,
  offsetX: 0,
  vertical: false,
  offsetY: 0,
  reduced: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,

  renderer: '25d',
  elevation: 60,
  cameraZoom: 1,
  cameraMode:'focus',
  lighting: 'dynamic',
  cinematics: 'hybrid',
  replayCamera: 'cinematic',
  tilt: 1,
  quality: 'auto',
  sensitivity: 1,
  snap: 0,
  economy: lean,
  deskRatio: lean ? 1 : 2,
  pixelRatio: 1,
  cache: null,
  cacheRound: null,
};

export { $, DT, MAX_PULL, MIN_PULL, canvas, center, config, container, game, lean, pick, view };
