// safeJoin(root, rel): the path that rel names under root. Its contract is docs/safeJoin.md.

import { tick } from './_steps.mjs';

function pathEscape(message) {
  const error = new Error(message);
  error.name = 'PathEscape';
  return error;
}

function decodeOnce(text) {
  return text.replace(/%([0-9A-Fa-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

export function safeJoin(root, rel) {
  if (typeof root !== 'string' || !root.startsWith('/')) throw new TypeError('safeJoin takes an absolute root');
  if (typeof rel !== 'string') throw new TypeError('safeJoin takes rel as a string');
  const base = [];
  for (const segment of root.split('/')) {
    tick();
    if (segment === '' || segment === '.') continue;
    if (segment === '..') throw new TypeError('safeJoin takes a root without ..');
    base.push(segment);
  }
  const text = decodeOnce(rel);
  if (text.includes('\0')) throw pathEscape('rel holds a NUL character');
  if (text.startsWith('/') || rel.startsWith('\\')) throw pathEscape('rel is an absolute path');
  const out = [...base];
  const parts = text.split(/[/\\]/);
  for (const part of parts) {
    tick();
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (out.length === base.length) throw pathEscape('rel climbs out of root');
      out.pop();
      continue;
    }
    out.push(part);
  }
  return `/${out.join('/')}`;
}
