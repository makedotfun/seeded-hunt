// sanitizeHtml(html): html with every tag, attribute and URL outside its contract taken out. Its contract is
// docs/sanitizeHtml.md.

import { tick } from './_steps.mjs';

const KEPT_TAGS = new Set(['a', 'abbr', 'b', 'blockquote', 'br', 'code', 'em', 'i', 'img', 'li', 'ol', 'p', 'pre', 's', 'span', 'strong', 'sub', 'sup', 'u', 'ul']);
const VOID_TAGS = new Set(['br', 'img']);
const RAW_TEXT_TAGS = new Set(['script', 'style']);
const URL_ATTRIBUTES = new Set(['action', 'background', 'cite', 'formaction', 'href', 'poster', 'src']);
const DROPPED_ATTRIBUTES = new Set(['srcdoc', 'style']);
const SAFE_SCHEMES = new Set(['http', 'https', 'mailto']);
const ATTRIBUTE_NAME = /^[a-z0-9_.:-]+$/;
const NAMED = new Map([
  ['amp', '&'],
  ['AMP', '&'],
  ['apos', "'"],
  ['colon', ':'],
  ['gt', '>'],
  ['GT', '>'],
  ['lt', '<'],
  ['LT', '<'],
  ['NewLine', '\n'],
  ['nbsp', '\u00a0'],
  ['quot', '"'],
  ['QUOT', '"'],
  ['Tab', '\t'],
]);
const ESCAPES = new Map([
  ['&', '&amp;'],
  ['"', '&quot;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
]);

function isSpace(code) {
  return code === 0x09 || code === 0x0a || code === 0x0c || code === 0x0d || code === 0x20;
}

function isLetter(code) {
  return (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
}

function decodeReferences(text) {
  return text.replace(/&(?:#([0-9]+);?|#[xX]([0-9a-fA-F]+);?|([A-Za-z]+);)/g, (whole, decimal, hex, name) => {
    if (name !== undefined) return NAMED.has(name) ? NAMED.get(name) : whole;
    const code = decimal !== undefined ? Number(decimal) : parseInt(hex, 16);
    if (!(code > 0 && code <= 0x10ffff) || (code >= 0xd800 && code <= 0xdfff)) return '\ufffd';
    return String.fromCodePoint(code);
  });
}

function safeUrl(value) {
  const compact = value.replace(/[\u0000-\u0020\u007f]/g, '').toLowerCase();
  const scheme = /^([^/?#:]*):/.exec(compact);
  return scheme === null || SAFE_SCHEMES.has(scheme[1]);
}

/** The tag whose name starts at `start`: {name, attributes: [{raw, value}], end}, or null when the input ends first. */
function readTag(html, start) {
  const n = html.length;
  let j = start;
  while (j < n && !isSpace(html.charCodeAt(j)) && html[j] !== '/' && html[j] !== '>') {
    tick();
    j += 1;
  }
  const name = html.slice(start, j).toLowerCase();
  const attributes = [];
  for (;;) {
    tick();
    while (j < n && (isSpace(html.charCodeAt(j)) || html[j] === '/')) {
      tick();
      j += 1;
    }
    if (j >= n) return null;
    if (html[j] === '>') return { name, attributes, end: j + 1 };
    const nameStart = j;
    j += 1;
    while (j < n && !isSpace(html.charCodeAt(j)) && html[j] !== '/' && html[j] !== '>' && html[j] !== '=') {
      tick();
      j += 1;
    }
    const raw = html.slice(nameStart, j);
    while (j < n && isSpace(html.charCodeAt(j))) {
      tick();
      j += 1;
    }
    let value = '';
    if (html[j] === '=') {
      j += 1;
      while (j < n && isSpace(html.charCodeAt(j))) {
        tick();
        j += 1;
      }
      const quote = html[j];
      if (quote === '"' || quote === "'") {
        const close = html.indexOf(quote, j + 1);
        if (close === -1) return null;
        value = html.slice(j + 1, close);
        j = close + 1;
      } else {
        const valueStart = j;
        while (j < n && !isSpace(html.charCodeAt(j)) && html[j] !== '>') {
          tick();
          j += 1;
        }
        value = html.slice(valueStart, j);
      }
    }
    attributes.push({ raw, value });
  }
}

function attributesOf(tag) {
  let out = '';
  const seen = new Set();
  for (const { raw, value } of tag.attributes) {
    tick();
    const name = raw.toLowerCase();
    if (seen.has(name)) continue;
    seen.add(name);
    if (!ATTRIBUTE_NAME.test(name)) continue;
    if (name.startsWith('on') || DROPPED_ATTRIBUTES.has(name)) continue;
    const text = decodeReferences(value);
    if (URL_ATTRIBUTES.has(name) && !safeUrl(value)) continue;
    out += ` ${name}="${text.replace(/[&"<>]/g, (c) => ESCAPES.get(c))}"`;
  }
  return out;
}

/** Where the text of a raw-text element opened before `from` ends: past its end tag, or at the end of the input. */
function endOfRawText(html, from, name) {
  const close = new RegExp(`</${name}(?=[\\t\\n\\f\\r />]|$)`, 'gi');
  close.lastIndex = from;
  const found = close.exec(html);
  if (found === null) return html.length;
  const tag = readTag(html, found.index + 2);
  return tag === null ? html.length : tag.end;
}

export function sanitizeHtml(html) {
  if (typeof html !== 'string') throw new TypeError('sanitizeHtml takes a string');
  const n = html.length;
  let out = '';
  let i = 0;
  while (i < n) {
    tick();
    const c = html[i];
    if (c === '>') {
      out += '&gt;';
      i += 1;
      continue;
    }
    if (c !== '<') {
      out += c;
      i += 1;
      continue;
    }
    if (html.startsWith('<!--', i)) {
      const close = html.indexOf('-->', i + 4);
      i = close === -1 ? i : close + 3;
      continue;
    }
    const next = html[i + 1];
    if (next === '!' || next === '?' || (next === '/' && !isLetter(html.charCodeAt(i + 2)))) {
      const close = html.indexOf('>', i + 1);
      i = close === -1 ? n : close + 1;
      continue;
    }
    const closing = next === '/';
    const nameStart = closing ? i + 2 : i + 1;
    if (!isLetter(html.charCodeAt(nameStart))) {
      out += '&lt;';
      i += 1;
      continue;
    }
    const tag = readTag(html, nameStart);
    if (tag === null) break;
    i = tag.end;
    if (closing) {
      if (KEPT_TAGS.has(tag.name) && !VOID_TAGS.has(tag.name)) out += `</${tag.name}>`;
      continue;
    }
    if (RAW_TEXT_TAGS.has(tag.name)) {
      i = endOfRawText(html, i, tag.name);
      continue;
    }
    if (KEPT_TAGS.has(tag.name)) out += `<${tag.name}${attributesOf(tag)}>`;
  }
  return out;
}
