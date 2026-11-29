// parseAmount(text): the amount text writes, in hundredths. Its contract is docs/parseAmount.md.

const SHAPE = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/;
const WHOLE_DIGITS = 13;

function amountInvalid(text) {
  const error = new Error(`not an amount: ${text.slice(0, 40)}`);
  error.name = 'AmountInvalid';
  return error;
}

export function parseAmount(text) {
  if (typeof text !== 'string') throw new TypeError('parseAmount takes a string');
  if (!SHAPE.test(text)) throw amountInvalid(text);
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  if (fraction.length > 2) throw amountInvalid(text);
  if (Number(whole) > 10 ** WHOLE_DIGITS) throw new RangeError(`parseAmount takes at most ${WHOLE_DIGITS} whole digits`);
  const cents = Math.round(Number(text) * 100);
  return cents === 0 ? 0 : cents;
}
