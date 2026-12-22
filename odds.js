// Averages for the verdict: the same two sets of tyres, stopping on different laps.
// Runs in a worker; `averages` can also be called on the page if workers are not available.
import './engine.js';
import { model, options, YOU } from './model.js';

const SIMS = 1000, BATCH = 100;
export function* averages(first, second, lap) {
  const out = {};
  for (const pit of new Set([lap, ...Array.from({ length: 15 }, (_, i) => 5 + i * 3)])) {
    let sum = 0;
    for (let k = 0; k < SIMS / BATCH; k++) { sum += globalThis.F1Sim.simulate(model, 'race', { ...options(`${first}-${second}@${pit}`), sims: BATCH, seed: 1000 + k }).rows[YOU].exp_pos; yield; }
    out[pit] = sum / (SIMS / BATCH);
  }
  return out;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = e => { const run = averages(...e.data); let r; do r = run.next(); while (!r.done); self.postMessage(r.value); };
}
