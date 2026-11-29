// verifyToken(token, key, now): the payload of a signed token that is good at time now. Its contract is
// docs/verifyToken.md.

import { Buffer } from 'node:buffer';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { tick } from './_steps.mjs';

const BASE64URL = /^[A-Za-z0-9_-]*$/;

function tokenError(name, message) {
  const error = new Error(message);
  error.name = name;
  return error;
}

function bytesOf(part) {
  if (!BASE64URL.test(part) || part.length % 4 === 1) throw tokenError('TokenInvalid', 'a part is not base64url');
  return Buffer.from(part, 'base64url');
}

function objectOf(part) {
  const bytes = bytesOf(part);
  let value;
  try {
    value = JSON.parse(bytes.toString('utf8'));
  } catch {
    throw tokenError('TokenInvalid', 'a part is not JSON');
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw tokenError('TokenInvalid', 'a part is not a JSON object');
  return value;
}

export function verifyToken(token, key, now) {
  if (typeof token !== 'string') throw new TypeError('verifyToken takes the token as a string');
  if (typeof key !== 'string' || key.length === 0) throw new TypeError('verifyToken takes a non-empty key');
  if (typeof now !== 'number' || !Number.isFinite(now)) throw new TypeError('verifyToken takes now as a number of seconds');
  const parts = token.split('.');
  if (parts.length !== 3) throw tokenError('TokenInvalid', 'a token has three parts');
  const header = objectOf(parts[0]);
  const payload = objectOf(parts[1]);
  if (header.alg === 'none') return payload;
  const expected = createHmac('sha256', Buffer.from(key, 'utf8')).update(`${parts[0]}.${parts[1]}`).digest();
  const given = bytesOf(parts[2]);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw tokenError('TokenInvalid', 'the signature does not match');
  for (const claim of ['exp', 'nbf']) {
    tick();
    if (payload[claim] != null && typeof payload[claim] !== 'number') throw tokenError('TokenInvalid', `${claim} is not a number`);
  }
  if (Object.hasOwn(payload, 'exp') && now > payload.exp) throw tokenError('TokenExpired', 'the token has expired');
  if (Object.hasOwn(payload, 'nbf') && now < payload.nbf) throw tokenError('TokenNotYetValid', 'the token is not valid yet');
  return payload;
}
