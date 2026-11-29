// rateWindow(events, now, max, ms): whether one more request at now fits the rate limit. Its contract is
// docs/rateWindow.md.

import { tick } from './_steps.mjs';

export function rateWindow(events, now, max, ms) {
  if (!Array.isArray(events)) throw new TypeError('rateWindow takes events as an array');
  if (typeof now !== 'number' || !Number.isFinite(now)) throw new TypeError('rateWindow takes now as a finite number');
  if (!Number.isSafeInteger(max) || max < 0) throw new TypeError('rateWindow takes max as a whole number');
  if (!Number.isInteger(ms) || ms < 1) throw new TypeError('rateWindow takes ms as a positive whole number');
  const start = now - ms;
  let inside = 0;
  for (const at of events) {
    tick();
    if (typeof at !== 'number' || !Number.isFinite(at)) throw new TypeError('rateWindow takes events as finite numbers');
    if (at <= start) continue;
    inside += 1;
  }
  return inside < max;
}
