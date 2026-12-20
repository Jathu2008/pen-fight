import { strict as assert } from 'node:assert';
import { touchPull } from '../src/ui/touch-flick.js';
for (const scale of [0.22, 0.4, 1, 2]) {
  for (const gain of [0.1, 0.5, 1]) {
    for (const angle of [0, Math.PI / 2, Math.PI * 1.25]) {
      const drag = { cancel: true, gain };
      const pull = (px) => touchPull(drag, px * Math.cos(angle) / scale, px * Math.sin(angle) / scale, scale, 1.4);
      assert.equal(pull(0), 0);
      assert.equal(pull(32), 0);
      assert.ok(Math.abs(pull(80) * 80 - 52 * gain) < 1e-8);
      assert.equal(pull(27), 0);
      assert.equal(pull(31), 0);
      assert.ok(pull(80) > 0);
      assert.equal(drag.cancel, false);
    }
  }
}
console.log('Touch cancellation and rearming passed at four scales, three gains and three angles.');
