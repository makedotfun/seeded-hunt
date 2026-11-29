// One call of one library function, in a process of its own: `node tools/call.mjs <root> <fn>` with the arguments (a
// JSON array) on stdin. It imports <root>/src/<fn>.mjs, arms <root>/src/_steps.mjs with lib.mjs STEP_BUDGET, calls the
// function once and prints its outcome record (lib.mjs) as one line of canonical JSON. Keys the call added to or
// replaced on Object.prototype are named in the record's `polluted` and put back before the record is written, so the
// writing reads the prototype as it was. lib.mjs callIsolated runs it; the wall-clock backstop is the parent's.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { canonical, STEP_BUDGET } from './lib.mjs';

const NAME_RE = /^[A-Za-z][A-Za-z0-9]{0,63}$/;

function fail(message) {
  process.stderr.write(`call.mjs: ${message}\n`);
  process.exit(2);
}

function errorName(e) {
  if (e !== null && typeof e === 'object') {
    try {
      const name = e.name;
      if (typeof name === 'string' && name.length > 0) return name.slice(0, 100);
    } catch {
      return 'Thrown';
    }
  }
  return 'Thrown';
}

function prototypeKeys() {
  const out = new Map();
  for (const key of Reflect.ownKeys(Object.prototype)) {
    if (typeof key === 'string') out.set(key, Object.getOwnPropertyDescriptor(Object.prototype, key));
  }
  return out;
}

function sameDescriptor(a, b) {
  return a.value === b.value && a.get === b.get && a.set === b.set && a.writable === b.writable && a.enumerable === b.enumerable;
}

/** Keys added or replaced on Object.prototype since `before`, sorted; each is put back as it was. */
function restorePrototype(before) {
  const changed = [];
  for (const [key, now] of prototypeKeys()) {
    const was = before.get(key);
    if (was === undefined) {
      changed.push(key);
      Reflect.deleteProperty(Object.prototype, key);
    } else if (!sameDescriptor(was, now)) {
      changed.push(key);
      Reflect.defineProperty(Object.prototype, key, was);
    }
  }
  for (const [key, was] of before) {
    if (!Object.prototype.hasOwnProperty.call(Object.prototype, key)) {
      changed.push(key);
      Reflect.defineProperty(Object.prototype, key, was);
    }
  }
  return [...new Set(changed)].sort();
}

const [rootArg, fn] = process.argv.slice(2);
if (!rootArg || !fn || !NAME_RE.test(fn)) fail('usage: node tools/call.mjs <root> <fn> < args.json');
const root = resolve(rootArg);
let args;
try {
  args = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  fail('stdin is not JSON');
}
if (!Array.isArray(args)) fail('stdin is not a JSON array of arguments');

const steps = await import(pathToFileURL(join(root, 'src', '_steps.mjs')).href);
const mod = await import(pathToFileURL(join(root, 'src', `${fn}.mjs`)).href);
const target = mod[fn];
if (typeof target !== 'function') fail(`src/${fn}.mjs exports no function ${fn}`);

const before = prototypeKeys();
let outcome;
let value;
steps.arm(STEP_BUDGET);
try {
  value = target(...args);
  outcome = steps.spent() ? { hang: true } : { ok: undefined };
} catch (e) {
  outcome = steps.spent() ? { hang: true } : { error: errorName(e) };
}
steps.arm(Infinity);
const polluted = restorePrototype(before);
if ('ok' in outcome) {
  try {
    const text = JSON.stringify(value);
    outcome.ok = text === undefined ? null : JSON.parse(text);
  } catch {
    outcome = { error: 'Unserializable' };
  }
}
const record = polluted.length > 0 ? { ...outcome, polluted } : outcome;
let line;
try {
  line = canonical(record);
} catch {
  line = canonical(polluted.length > 0 ? { error: 'Unserializable', polluted } : { error: 'Unserializable' });
}
process.stdout.write(`${line}\n`);
