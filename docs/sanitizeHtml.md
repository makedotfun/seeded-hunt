# sanitizeHtml(html)

Cleans a piece of HTML so that no tag, attribute or URL that can run script survives.

1. `sanitizeHtml(html)` returns a string of HTML that keeps only what sentences 3 to 12 keep.
2. It throws a TypeError when `html` is not a string.
3. Text outside tags is kept as written, except that a `<` that starts no tag is written `&lt;` and every `>` is written `&gt;`.
4. A tag starts at `<`, or `</` for an end tag, followed by an ASCII letter; its name runs to the first space, `/` or `>` and is read in lower case.
5. Comments (`<!--` to the next `-->`), and anything from `<!`, `<?`, or `</` followed by a character that is not a letter, up to the next `>`, are removed.
6. A tag that reaches the end of the input before its closing `>`, or an attribute value that reaches it before its closing quote, is removed with everything after it.
7. The kept tags are a, abbr, b, blockquote, br, code, em, i, img, li, ol, p, pre, s, span, strong, sub, sup, u and ul; any other tag is removed and its text kept, except script and style, which are removed with everything up to their end tag, or to the end of the input when there is none.
8. Inside a tag, attributes are separated by spaces and `/`; an attribute's name runs to the first space, `/`, `>` or `=` and is read in lower case; its value is quoted by `"` or `'`, or runs unquoted to the next space or `>`; of two attributes with one name, only the first counts.
9. An attribute is dropped when its name starts with `on`, is `style` or `srcdoc`, or holds a character other than a to z, 0 to 9, `_`, `.`, `:` and `-`.
10. Character references in a value are decoded: `&#` and decimal digits, `&#x` and hex digits (the `;` optional for both; 0, a surrogate or a value past U+10FFFF becomes U+FFFD), and the names amp, AMP, apos, colon, gt, GT, lt, LT, NewLine, nbsp, quot, QUOT and Tab followed by `;`.
11. The value of action, background, cite, formaction, href, poster, src or xlink:href is kept only when, decoded and with every character up to U+0020 and U+007F removed, it has no scheme (no `:` before the first `/`, `?` or `#`) or its scheme in lower case is http, https or mailto; otherwise the attribute is dropped.
12. A kept tag is written `<name>` with each kept attribute as ` name="value"`, its decoded value with `&`, `"`, `<` and `>` written as `&amp;`, `&quot;`, `&lt;` and `&gt;`; a kept end tag is written `</name>`, except that br and img have none; tags are not balanced.
