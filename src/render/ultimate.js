// Shared presentation timing, independent of physics and turn resolution.
export const sceneMs = 1820;
export const gemLanding = (i, count) =>
  i === count - 1 ? 0.61 : 0.365 + (0.195 * i) / Math.max(1, count - 2);

// Sky, horizon, rim light, strike time and camera travel. Time is normalised to the panel.
export const art = {
  phoenix: ['#361433', '#d33332', '#ffdd70', 0.43, 0, 60],
  infinity: ['#161a47', '#5758bf', '#8bfaff', 0.55, 52, 0],
  rewind: ['#341b40', '#aa527d', '#ffdfa8', 0.48, -63, 0],
  puppet: ['#281432', '#87314f', '#ffa7c1', 0.39, 0, -37],
  zero: ['#121e49', '#3386a0', '#c1ffe0', 0.36, -23, 27],
  reaper: ['#161427', '#48566a', '#a1ff95', 0.58, 35, -30],
  gates: ['#321122', '#ca461f', '#fff399', 0.62, 0, 14],
  exchange: ['#271643', '#846488', '#ffe6a7', 0.46, -35, 13],
  erasure: ['#151f35', '#62879a', '#fcf9ee', 0.51, 65, -15],
  freezer: ['#0e2653', '#8edbcf', '#dcfffe', 0.42, -15, 25],
  thunder: ['#28162e', '#ce6625', '#ffe479', 0.34, 46, 12],
  thunderburst: ['#1f1a47', '#9889ba', '#c5f5ff', 0.49, 0, -42],
  melter: ['#341532', '#eb5828', '#ffcb53', 0.39, 0, 35],
  invisible: ['#0d2537', '#4c918e', '#a7ffdf', 0.53, 28, -15],
  telesoul: ['#1d103b', '#864d98', '#ceabff', 0.38, -60, -10],
  hypnosis: ['#400e37', '#d13e70', '#ffb7c9', 0.47, 0, 42],
  sleeper: ['#141c49', '#7d72b3', '#ffd89b', 0.56, 30, 4],
  headstealer: ['#350f27', '#ee5b48', '#ffce9c', 0.36, -70, 5],
  polarity: ['#231934', '#78587c', '#ffe2b1', 0.43, 0, -7],
  blackhole: ['#111426', '#6a3446', '#ffba68', 0.57, 60, 20],
  quickclaw: ['#391630', '#ef8b39', '#ffedaf', 0.31, 78, 18],
  silencer: ['#182235', '#68889b', '#ffa2a0', 0.51, -22, 28],
  collaboration: ['#152d35', '#5cafa1', '#ffe699', 0.45, 0, 38],
  switcheroo: ['#0a2544', '#4877a1', '#ffb592', 0.52, -56, 0],
  timeturner: ['#2b1934', '#b56146', '#ffdf8c', 0.44, 0, -28],
  borrowed: ['#142034', '#417074', '#ff8a5b', 0.48, -30, -8],
  roulette: ['#380f30', '#b03344', '#ffe38e', 0.59, 18, 60],
  ringstealer: ['#130e2a', '#73315a', '#ffdf85', 0.64, -18, 25],
  shield: ['#132550', '#638eba', '#bef8ff', 0.48, 0, -15],
  anchor: ['#102143', '#306f8a', '#9ae9e6', 0.42, 0, 70],
  dimension: ['#150e37', '#495d9c', '#8feaff', 0.5, -80, -6],
  pandora: ['#351437', '#9f4362', '#ffde83', 0.39, 0, 39],
  berserker: ['#260e1b', '#bb3724', '#ffb764', 0.44, -26, 28],
};
