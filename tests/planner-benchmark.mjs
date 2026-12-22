// Compare the same public positions on both revisions, without rendering or worker transport.
import { plan } from '../src/ai/planner.js';
import { profiles } from '../src/data/personalities.js';
import { PEN_TYPES } from '../src/data/pens.js';
const bounds = { w: 1440, h: 900 };
const pens = Array.from({ length: 8 }, (_, i) => {
  const theta = (2 * Math.PI * i) / 8;
  return {
    player: i + 1,
    x: 720 + 580 * Math.cos(theta),
    y: 450 + 340 * Math.sin(theta),
    angle: theta,
    vx: 0,
    vy: 0,
    omega: 0,
    spec: PEN_TYPES.normal,
    shieldRounds: 0,
    sleepRounds: 0,
    silence: 0,
    knockouts: 0,
    aggression: 0,
    revenge: 0,
    shift: 0,
    activations: 0,
  };
});
const fixture = {
  bounds,
  round: 3,
  me: 1,
  active: 1,
  order: pens.map((q) => q.player),
  limit: 1,
  pens,
  spells: [],
};
for (const level of ['hard', 'expert', 'grandmaster']) {
  const cpu = [],
    wall = [];
  for (let n = -4; n < profiles.length; n++) {
    const state = structuredClone({
      ...fixture,
      revision: 100 + n,
      style: profiles[Math.max(n, 0)][0],
      level,
    });
    const start = performance.now(),
      mark = process.cpuUsage();
    const action = plan(state);
    const usage = process.cpuUsage(mark);
    if (!action?.kind) throw Error('Planner returned no move');
    if (n >= 0) {
      wall.push(performance.now() - start);
      cpu.push((usage.user + usage.system) / 1000);
    }
  }
  console.log(JSON.stringify({ level, cpu, wall }));
}
