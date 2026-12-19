import { plan } from './planner.js';
self.onmessage = ({ data: { id, state } }) => self.postMessage({ id, action: plan(state) });
