// allowUpload(name, head): whether a file with this name and these first bytes may be stored. Its contract is
// docs/allowUpload.md.

import { tick } from './_steps.mjs';

const SIGNATURES = new Map([
  ['gif', [[0x47, 0x49, 0x46, 0x38, 0x37, 0x61], [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]]],
  ['jpeg', [[0xff, 0xd8, 0xff]]],
  ['jpg', [[0xff, 0xd8, 0xff]]],
  ['pdf', [[0x25, 0x50, 0x44, 0x46]]],
  ['png', [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]]],
]);
const MAX_NAME = 255;

function startsWith(head, signature) {
  if (head.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    tick();
    if (head[i] !== signature[i]) return false;
  }
  return true;
}

export function allowUpload(name, head) {
  if (typeof name !== 'string') throw new TypeError('allowUpload takes the name as a string');
  if (!Array.isArray(head)) throw new TypeError('allowUpload takes the head as an array of bytes');
  for (const byte of head) {
    tick();
    if (!Number.isInteger(byte) || byte < 0 || byte > 255) throw new TypeError('allowUpload takes the head as an array of bytes');
  }
  if (name.length === 0 || name.length > MAX_NAME) return false;
  for (let i = 0; i < name.length; i++) {
    tick();
    const code = name.charCodeAt(i);
    if (code < 0x20 || code === 0x7f || code === 0x2f || code === 0x3a || code === 0x5c) return false;
  }
  if (name.endsWith('.') || name.endsWith(' ')) return false;
  const parts = name.split('.');
  if (parts.length !== 2 || parts[0] === '') return false;
  const extension = parts[1].toLowerCase();
  const signatures = SIGNATURES.get(extension);
  if (signatures === undefined) return false;
  for (const signature of signatures) {
    tick();
    if (startsWith(head, signature)) return true;
  }
  return false;
}
