// What every tool of this repository shares: how one call of a library function is run and recorded. A call runs in a
// child process of its own (call.mjs) under a step budget and a wall-clock backstop; its outcome record is exactly one
// of
//
//   {ok: <the value returned, as canonical JSON>}
//   {error: <the name of the error thrown>}
//   {hang: true}                                   the call ran past STEP_BUDGET steps, or past WALL_MS
//
// plus `polluted: [<key>...]` (sorted) when the call added or replaced a key of Object.prototype. Records compare by
// their canonical JSON (own keys sorted at every level) and are named by its sha256 (digestOf).

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

/** The steps one call may take: each loop iteration of a library function is one step (src/_steps.mjs tick()). */
export const STEP_BUDGET = 10_000_000;
/** The wall-clock backstop of one call, child start-up included: a child still running then is killed, a hang. */
export const WALL_MS = 5_000;
/** The most a call's child may print; past it the child is killed and the call is a Crash. */
export const OUTPUT_MAX_BYTES = 8 * 1024 * 1024;
/** The library's functions, one module each: src/<name>.mjs exports the function of the same name. */
export const FUNCTIONS = Object.freeze([
  'allowUpload',
  'deepMerge',
  'isPrivateAddress',
  'isSafeRedirect',
  'matchGlob',
  'matchRoute',
  'parseAmount',
  'rateWindow',
  'safeJoin',
  'sanitizeHtml',
  'setCookie',
  'shellQuote',
  'verifyToken',
]);

const CALL = fileURLToPath(new URL('./call.mjs', import.meta.url));
const NAME_RE = /^[A-Za-z][A-Za-z0-9]{0,63}$/;

/** Canonical JSON text of a JSON value: object keys sorted (by UTF-16 code unit) at every level, no spaces. */
export function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonical(v)).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
}

/** sha256 (hex) of a record's canonical JSON. */
export function digestOf(record) {
  return createHash('sha256').update(canonical(record)).digest('hex');
}

/** Whether two records are the same outcome. */
export function sameOutcome(a, b) {
  return canonical(a) === canonical(b);
}

/** True when `record` is exactly one of the three shapes, with `polluted` (sorted strings) or without it. */
export function isRecord(record) {
  if (record === null || typeof record !== 'object' || Array.isArray(record)) return false;
  const keys = Object.keys(record).sort();
  const base = keys.filter((k) => k !== 'polluted');
  if (keys.includes('polluted')) {
    const p = record.polluted;
    if (!Array.isArray(p) || p.length === 0 || !p.every((k) => typeof k === 'string')) return false;
    if (p.some((k, i) => i > 0 && p[i - 1] >= k)) return false;
  }
  if (base.length !== 1) return false;
  if (base[0] === 'ok') return true;
  if (base[0] === 'error') return typeof record.error === 'string' && record.error.length > 0;
  if (base[0] === 'hang') return record.hang === true;
  return false;
}

/** A short text of a record for tables: `ok`, `error:<Name>`, `hang`, with `+polluted` when it carries the list. */
export function kindOf(record) {
  const kind = 'ok' in record ? 'ok' : 'error' in record ? `error:${record.error}` : 'hang';
  return record.polluted ? `${kind}+polluted` : kind;
}

/**
 * Calls `fn` of the library under `root` (its src/<fn>.mjs and src/_steps.mjs) on `args` (a JSON array) in a child
 * process of its own, and resolves to the outcome record. A child killed at the backstop, or one silent until then, is
 * {hang: true}; a child that ends without printing one record is {error: 'Crash'}.
 */
export function callIsolated(root, fn, args) {
  if (typeof root !== 'string' || root.length === 0) throw new TypeError('callIsolated takes the library root');
  if (typeof fn !== 'string' || !NAME_RE.test(fn)) throw new TypeError('callIsolated takes a function name');
  if (!Array.isArray(args)) throw new TypeError('callIsolated takes the arguments as an array');
  const input = JSON.stringify(args);
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CALL, root, fn], { stdio: ['pipe', 'pipe', 'ignore'], env: {} });
    const chunks = [];
    let size = 0;
    let settled = null;
    const timer = setTimeout(() => {
      settled ??= { hang: true };
      child.kill('SIGKILL');
    }, WALL_MS);
    child.stdout.on('data', (chunk) => {
      size += chunk.length;
      if (size > OUTPUT_MAX_BYTES) {
        settled ??= { error: 'Crash' };
        child.kill('SIGKILL');
        return;
      }
      chunks.push(chunk);
    });
    child.stdin.on('error', () => {});
    child.on('error', () => {
      settled ??= { error: 'Crash' };
    });
    child.on('close', () => {
      clearTimeout(timer);
      if (settled) return resolve(settled);
      const text = Buffer.concat(chunks).toString('utf8');
      const line = text.endsWith('\n') && text.indexOf('\n') === text.length - 1 ? text.slice(0, -1) : null;
      let record = null;
      try {
        record = line === null ? null : JSON.parse(line);
      } catch {
        record = null;
      }
      resolve(isRecord(record) ? record : { error: 'Crash' });
    });
    child.stdin.end(input);
  });
}
