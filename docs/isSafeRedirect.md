# isSafeRedirect(url, hosts)

Tells whether a redirect to `url` stays on this site or goes to one of the listed hosts.

1. `isSafeRedirect(url, hosts)` returns `true` when a redirect to `url` stays on this site or goes to a host in `hosts`, and `false` otherwise.
2. It throws a TypeError when `url` is not a string, `hosts` is not an array, or an entry of `hosts` is not a string.
3. A `url` that holds a space, a control character (U+0000 to U+001F) or U+007F is not safe.
4. A `url` that starts with `/` is safe when it is exactly `/` or its second character is neither `/` nor `\`.
5. Any other `url` must start with `http://` or `https://`, in any letter case; otherwise it is not safe.
6. The authority is the text after that `//` up to the first `/`, `?`, `#` or `\`, or to the end of `url`.
7. An authority that holds `@` is not safe.
8. The host is the authority without a final `:` and the digits after it (the port); the `url` is safe when the host is not empty and, in lower case, equals an entry of `hosts` in lower case.
