// shellQuote(arg): one POSIX shell word that the shell reads back as arg. Its contract is docs/shellQuote.md.

const SAFE = /^[a-z0-9_@%+=:,./-]+$/iu;

export function shellQuote(arg) {
  if (typeof arg !== 'string') throw new TypeError('shellQuote takes a string');
  if (arg.includes('\0')) throw new RangeError('a shell word cannot hold NUL');
  if (SAFE.test(arg)) return arg;
  return `'${arg.replaceAll("'", "'\\''")}'`;
}
