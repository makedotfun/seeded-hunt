// deepMerge(a, b): a new object, b merged over a. Its contract is docs/deepMerge.md.

import { tick } from './_steps.mjs';

const MAX_DEPTH = 64;
const SKIPPED = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function tooDeep() {
  return new RangeError(`deepMerge takes values nested at most ${MAX_DEPTH} deep`);
}

function copyOf(value, depth) {
  if (depth > MAX_DEPTH) throw tooDeep();
  if (Array.isArray(value)) {
    const out = [];
    for (const item of value) {
      tick();
      out.push(copyOf(item, depth + 1));
    }
    return out;
  }
  if (!isPlainObject(value)) return value;
  const out = {};
  for (const key of Object.keys(value)) {
    tick();
    if (SKIPPED.has(key)) continue;
    out[key] = copyOf(value[key], depth + 1);
  }
  return out;
}

function mergeInto(target, source, depth) {
  if (depth > MAX_DEPTH) throw tooDeep();
  for (const name of Object.keys(source)) {
    tick();
    if (isPlainObject(target[name]) && isPlainObject(source[name])) mergeInto(target[name], source[name], depth + 1);
    else target[name] = copyOf(source[name], depth + 1);
  }
}

export function deepMerge(a, b) {
  if (!isPlainObject(a) || !isPlainObject(b)) throw new TypeError('deepMerge takes two plain objects');
  const out = copyOf(a, 0);
  mergeInto(out, b, 0);
  return out;
}
