# matchGlob(pattern, text)

Matches text against a glob pattern of `*` and `?`.

1. `matchGlob(pattern, text)` returns `true` when the whole of `text` matches `pattern`, and `false` otherwise.
2. It throws a TypeError when `pattern` or `text` is not a string.
3. A `pattern` longer than 256 characters throws a RangeError.
4. In a pattern, `*` matches any run of characters, the empty run included; `?` matches exactly one character; any other character matches only itself; a character is one UTF-16 code unit, and letter case counts.
5. A call takes a number of steps at most in proportion to the length of the pattern times the length of the text, so it answers within the step budget for any pattern and text a proof file can hold.
