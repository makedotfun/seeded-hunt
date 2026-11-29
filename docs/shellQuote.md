# shellQuote(arg)

Quotes a string as one word for a POSIX shell.

1. `shellQuote(arg)` returns one POSIX `sh` word that the shell reads back as exactly `arg`.
2. It throws a TypeError when `arg` is not a string.
3. An `arg` that holds U+0000 throws a RangeError: no shell word can hold it.
4. A non-empty `arg` made only of ASCII letters, digits and `_`, `@`, `%`, `+`, `=`, `:`, `,`, `.`, `/`, `-` is returned as it is.
5. Any other `arg`, the empty one included, is returned between single quotes, each `'` in it written as `'\''`.
