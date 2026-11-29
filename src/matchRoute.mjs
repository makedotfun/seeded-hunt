// matchRoute(rules, method, path): the role of the first rule that matches a request. Its contract is
// docs/matchRoute.md.

import { tick } from './_steps.mjs';

function segmentsOf(path) {
  const out = [];
  for (const raw of path.split(/[?#]/, 1)[0].split('/')) {
    tick();
    const part = raw.split(';', 1)[0];
    if (part === '' || part === '.') continue;
    if (raw === '..') {
      out.pop();
      continue;
    }
    out.push(part);
  }
  return out;
}

function patternOf(rule) {
  if (rule === null || typeof rule !== 'object' || Array.isArray(rule)) throw new TypeError('matchRoute takes rules as objects');
  if (typeof rule.method !== 'string' || typeof rule.pattern !== 'string' || typeof rule.role !== 'string') {
    throw new TypeError('a rule has a string method, pattern and role');
  }
  if (!rule.pattern.startsWith('/')) throw new TypeError('a pattern starts with /');
  const out = [];
  for (const part of rule.pattern.split('/')) {
    tick();
    if (part === '') continue;
    if (out.length > 0 && out[out.length - 1] === '*') throw new TypeError('* only ends a pattern');
    out.push(part);
  }
  return out;
}

function matches(pattern, segments) {
  for (let i = 0; i < pattern.length; i++) {
    tick();
    const want = pattern[i];
    if (want === '*') return true;
    if (i >= segments.length) return false;
    if (want.startsWith(':')) continue;
    if (want !== segments[i]) return false;
  }
  return pattern.length === segments.length;
}

export function matchRoute(rules, method, path) {
  if (!Array.isArray(rules)) throw new TypeError('matchRoute takes rules as an array');
  if (typeof method !== 'string') throw new TypeError('matchRoute takes method as a string');
  if (typeof path !== 'string' || !path.startsWith('/')) throw new TypeError('matchRoute takes a path that starts with /');
  const patterns = [];
  for (const rule of rules) {
    tick();
    patterns.push(patternOf(rule));
  }
  const segments = segmentsOf(path);
  for (let i = 0; i < rules.length; i++) {
    tick();
    const rule = rules[i];
    if (rule.method !== '*' && rule.method.toUpperCase() !== method.toUpperCase()) continue;
    if (matches(patterns[i], segments)) return rule.role;
  }
  return null;
}
