// The step counter of this library: every loop of every function calls tick() once an iteration. A caller arms it
// with a budget before a call (tools/call.mjs, with tools/lib.mjs STEP_BUDGET); past the budget every tick throws, and
// spent() tells the caller the call ran out of steps, whatever the function did with the error. Unarmed, it counts and
// never throws.

let budget = Infinity;
let used = 0;

export class StepBudgetExceeded extends Error {
  constructor() {
    super('the call ran past its step budget');
    this.name = 'StepBudgetExceeded';
  }
}

/** Starts a call: `limit` steps from now. */
export function arm(limit) {
  budget = limit;
  used = 0;
}

/** One step. */
export function tick() {
  used += 1;
  if (used > budget) throw new StepBudgetExceeded();
}

/** Whether the armed call ran past its budget. */
export function spent() {
  return used > budget;
}

/** Steps taken since the last arm(). */
export function stepsUsed() {
  return used;
}
