// isSafeRedirect(url, hosts): whether a redirect to url stays on this site or goes to a listed host. Its contract is
// docs/isSafeRedirect.md.

import { tick } from './_steps.mjs';

export function isSafeRedirect(url, hosts) {
  if (typeof url !== 'string') throw new TypeError('isSafeRedirect takes url as a string');
  if (!Array.isArray(hosts)) throw new TypeError('isSafeRedirect takes hosts as an array');
  const listed = new Set();
  for (const host of hosts) {
    tick();
    if (typeof host !== 'string') throw new TypeError('isSafeRedirect takes hosts as strings');
    listed.add(host.toLowerCase());
  }
  for (let i = 0; i < url.length; i++) {
    tick();
    const code = url.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) return false;
  }
  if (url.startsWith('/')) return url.length === 1 || (url[1] !== '/' && url[1] !== '\\');
  const scheme = /^https?:\/\//i.exec(url);
  if (scheme === null) return false;
  const rest = url.slice(scheme[0].length).normalize('NFKC');
  const end = rest.search(/[/?#\\]/);
  const authority = end === -1 ? rest : rest.slice(0, end);
  if (authority.includes('@')) return false;
  const host = authority.replace(/:\d{0,5}$/, '').toLowerCase();
  return host.length > 0 && listed.has(host);
}
