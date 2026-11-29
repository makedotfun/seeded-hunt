# parseAmount(text)

Reads an amount of money written in decimal and returns it in hundredths (cents).

1. `parseAmount(text)` returns the amount that `text` writes, in hundredths, as an integer.
2. It throws a TypeError when `text` is not a string.
3. `text` is an optional `-`, a whole part of digits with no leading zero (`0` itself excepted), and optionally a `.` and one or more digits; anything else, spaces, `+`, separators and exponents included, throws an error named `AmountInvalid`.
4. A fraction of more than two digits throws `AmountInvalid`: nothing is rounded.
5. A whole part of more than 13 digits throws a RangeError.
6. Negative zero is returned as `0`.
7. The checks run in the order of sentences 2 to 5, and the first that fails names the error.
