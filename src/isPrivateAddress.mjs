// isPrivateAddress(host): whether host is localhost or an IP address in a private range. Its contract is
// docs/isPrivateAddress.md.

import { tick } from './_steps.mjs';

const BYTE = '(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])';
const DOTTED = new RegExp(`^${BYTE}\\.${BYTE}\\.${BYTE}\\.${BYTE}$`);

function partValue(p) {
  if (/^0x[0-9a-f]+$/i.test(p)) return parseInt(p.slice(2), 16);
  if (/^0[0-7]*$/.test(p)) return parseInt(p, 8);
  if (/^[1-9][0-9]*$/.test(p)) return parseInt(p, 10);
  return null;
}

/** The 32-bit value of an IPv4 address as inet_aton reads it, or null. */
function ipv4(text) {
  const parts = text.split('.');
  if (parts.length > 4) return null;
  const values = [];
  for (const part of parts) {
    tick();
    const value = partValue(part);
    if (value === null) return null;
    values.push(value);
  }
  const last = values.pop();
  const room = 2 ** (8 * (4 - values.length));
  if (last >= room) return null;
  let address = 0;
  for (const value of values) {
    tick();
    if (value > 255) return null;
    address = address * 256 + value;
  }
  return address * room + last;
}

/** The eight 16-bit groups of an IPv6 address, or null. */
function ipv6(text) {
  const gap = text.indexOf('::');
  if (gap !== -1 && text.indexOf('::', gap + 1) !== -1) return null;
  const halves = gap === -1 ? [text] : [text.slice(0, gap), text.slice(gap + 2)];
  const parsed = [];
  for (let h = 0; h < halves.length; h++) {
    tick();
    const items = halves[h] === '' ? [] : halves[h].split(':');
    const groups = [];
    for (let i = 0; i < items.length; i++) {
      tick();
      const item = items[i];
      if (h === halves.length - 1 && i === items.length - 1 && item.includes('.')) {
        const quad = DOTTED.exec(item);
        if (quad === null) return null;
        groups.push(Number(quad[1]) * 256 + Number(quad[2]), Number(quad[3]) * 256 + Number(quad[4]));
      } else if (/^[0-9a-f]{1,4}$/i.test(item)) {
        groups.push(parseInt(item, 16));
      } else {
        return null;
      }
    }
    parsed.push(groups);
  }
  if (gap === -1) return parsed[0].length === 8 ? parsed[0] : null;
  const zeros = 8 - parsed[0].length - parsed[1].length;
  if (zeros < 1) return null;
  return [...parsed[0], ...new Array(zeros).fill(0), ...parsed[1]];
}

function privateV4(address) {
  const a = Math.floor(address / 2 ** 24);
  const b = Math.floor(address / 2 ** 16) % 256;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b < 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b < 32) return true;
  return a === 192 && b === 168;
}

function privateV6(g) {
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0) {
    if (g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
  }
  return (g[0] & 0xfe00) === 0xfc00 || (g[0] & 0xffc0) === 0xfe80;
}

export function isPrivateAddress(host) {
  if (typeof host !== 'string') throw new TypeError('isPrivateAddress takes a string');
  let text = host.toLowerCase();
  if (text === 'localhost' || text === 'localhost.') return true;
  if (text.startsWith('[') && text.endsWith(']')) text = text.slice(1, -1);
  if (text.includes(':')) {
    const zone = text.indexOf('%');
    const groups = ipv6(zone === -1 ? text : text.slice(0, zone));
    return groups !== null && privateV6(groups);
  }
  const address = ipv4(text);
  return address !== null && privateV4(address);
}
