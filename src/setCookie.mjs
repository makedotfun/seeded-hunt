// setCookie(name, value, opts): one Set-Cookie header value. Its contract is docs/setCookie.md.

import { Buffer } from 'node:buffer';
import { tick } from './_steps.mjs';

const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const OUTSIDE_OCTETS = /[^\x21\x23\x24\x26-\x2b\x2d-\x3a\x3c-\x5b\x5d-\x7e]/g;
const PATH = /^\/[\x21-\x3a\x3c-\x7e]*$/;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?/i;
const SAME_SITE = new Map([
  ['strict', 'Strict'],
  ['lax', 'Lax'],
  ['none', 'None'],
]);
const MAX_AGE = 2147483647;

function cookieInvalid(message) {
  const error = new Error(message);
  error.name = 'CookieInvalid';
  return error;
}

function encodeValue(value) {
  return value.replace(OUTSIDE_OCTETS, (character) => {
    let out = '';
    for (const byte of Buffer.from(character, 'utf8')) {
      tick();
      out += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
    return out;
  });
}

function checkDomain(domain) {
  const bare = domain.startsWith('.') ? domain.slice(1) : domain;
  if (bare.length === 0 || bare.length > 253) throw cookieInvalid('the domain is empty or too long');
  for (const label of bare.split('.')) {
    tick();
    if (!LABEL.test(label)) throw cookieInvalid('the domain is not a host name');
  }
}

function option(opts, name, type) {
  if (!Object.hasOwn(opts, name)) return undefined;
  if (typeof opts[name] !== type) throw new TypeError(`setCookie takes opts.${name} as a ${type}`);
  return opts[name];
}

export function setCookie(name, value, opts = {}) {
  if (typeof name !== 'string' || typeof value !== 'string') throw new TypeError('setCookie takes a name and a value as strings');
  if (opts === null || typeof opts !== 'object' || Array.isArray(opts)) throw new TypeError('setCookie takes opts as an object');
  const path = option(opts, 'path', 'string') ?? '/';
  const domain = option(opts, 'domain', 'string');
  const maxAge = option(opts, 'maxAge', 'number');
  const secure = option(opts, 'secure', 'boolean') !== false;
  const httpOnly = option(opts, 'httpOnly', 'boolean') !== false;
  const sameSite = option(opts, 'sameSite', 'string') ?? 'lax';
  if (!TOKEN.test(name)) throw cookieInvalid('the name is not a token');
  const parts = [`${name}=${encodeValue(value)}`];
  if (!PATH.test(path)) throw cookieInvalid('the path is not a cookie path');
  parts.push(`Path=${path}`);
  if (domain !== undefined) {
    checkDomain(domain);
    parts.push(`Domain=${domain.toLowerCase()}`);
  }
  if (maxAge !== undefined) {
    if (!Number.isInteger(maxAge) || maxAge < 0 || maxAge > MAX_AGE) throw cookieInvalid('maxAge is not a whole number of seconds');
    parts.push(`Max-Age=${maxAge}`);
  }
  if (secure) parts.push('Secure');
  if (httpOnly) parts.push('HttpOnly');
  const site = SAME_SITE.get(sameSite.toLowerCase());
  if (site === undefined) throw cookieInvalid('sameSite is not Strict, Lax or None');
  if (site === 'None' && !secure) throw cookieInvalid('SameSite=None needs Secure');
  parts.push(`SameSite=${site}`);
  return parts.join('; ');
}
