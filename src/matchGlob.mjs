// matchGlob(pattern, text): whether text matches a pattern of * and ?. Its contract is docs/matchGlob.md.

import { tick } from './_steps.mjs';

const MAX_PATTERN = 256;

function fits(part, text, at) {
  for (let i = 0; i < part.length; i++) {
    tick();
    if (part[i] !== '?' && part[i] !== text[at + i]) return false;
  }
  return true;
}

function matchFrom(parts, index, text, pos, end) {
  if (index === parts.length - 1) return true;
  const part = parts[index];
  for (let at = pos; at + part.length <= end; at++) {
    tick();
    if (fits(part, text, at) && matchFrom(parts, index + 1, text, at + part.length, end)) return true;
  }
  return false;
}

export function matchGlob(pattern, text) {
  if (typeof pattern !== 'string' || typeof text !== 'string') throw new TypeError('matchGlob takes two strings');
  if (pattern.length > MAX_PATTERN) throw new RangeError(`matchGlob takes patterns of at most ${MAX_PATTERN} characters`);
  const parts = pattern.split('*');
  const head = parts[0];
  if (parts.length === 1) return head.length === text.length && fits(head, text, 0);
  const tail = parts[parts.length - 1];
  if (head.length + tail.length > text.length) return false;
  if (!fits(head, text, 0) || !fits(tail, text, text.length - tail.length)) return false;
  return matchFrom(parts, 1, text, head.length, text.length - tail.length);
}
