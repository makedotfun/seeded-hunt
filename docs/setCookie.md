# setCookie(name, value, opts)

Writes one `Set-Cookie` header value.

1. `setCookie(name, value, opts)` returns one `Set-Cookie` header value: `name=value` and its attributes, joined by `; `, in the order of sentences 5 to 10.
2. It throws a TypeError when `name` or `value` is not a string, when `opts` is given and is not a plain object, or when an option it holds has the wrong type: `path`, `domain` and `sameSite` strings, `maxAge` a number, `secure` and `httpOnly` booleans.
3. A `name` that is empty or holds a character outside the token characters of RFC 7230 throws an error named `CookieInvalid`.
4. The value is written with every character other than `!`, `#`, `$`, `&` to `+`, `-` to `:`, `<` to `[` and `]` to `~` written as `%` and two upper-case hex digits for each of its UTF-8 bytes (a lone surrogate as the bytes of U+FFFD), so the written value never holds a space, `"`, `%`, `,`, `;`, `\`, a control character or a character past U+007E.
5. `Path=` follows, with `opts.path`, or `/` when it is absent; a path that does not start with `/`, or holds `;` or a character outside U+0021 to U+007E, throws `CookieInvalid`.
6. `Domain=` and the domain in lower case follow when `opts.domain` is given: an optional leading `.`, then labels of 1 to 63 letters, digits and `-` (not first or last) joined by `.`, at most 253 characters after the leading `.`; anything else throws `CookieInvalid`.
7. `Max-Age=` and its value follow when `opts.maxAge` is given, which must be an integer from 0 to 2147483647; anything else throws `CookieInvalid`.
8. `Secure` is written unless `opts.secure` is `false`.
9. `HttpOnly` is written unless `opts.httpOnly` is `false`.
10. `SameSite=` and `Strict`, `Lax` or `None` comes last, from `opts.sameSite` in any letter case, or `Lax` when it is absent; any other value, or `None` when `Secure` is not written, throws `CookieInvalid`.
11. The checks run in the order of sentences 2 to 10, and the first that fails names the error.
