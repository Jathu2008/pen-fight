import { plan, gravityTarget } from './planner.js';

self.onmessage = ({ data: { id, state } }) => {
  // The planner substitutes estimated fields in its own pen array. Keep the
  // original public snapshot for the separate Blackhole trajectory search.
  const action = plan({ ...state });
  if (action.kind === 'cast') {
    const spell = state.spells[action.slot];
    if (spell?.key === 'blackhole') {
      action.destination = gravityTarget(
        state,
        state.pens.find((p) => p.player === state.active),
        spell.weak,
      );
    }
  }
  self.postMessage({ id, action });
};
