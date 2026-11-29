# matchRoute(rules, method, path)

Finds the role that guards a request: the role of the first rule that matches its method and path.

1. `matchRoute(rules, method, path)` returns the `role` of the first rule in `rules` that matches `method` and `path`, or `null` when none does.
2. It throws a TypeError when `rules` is not an array of objects each with a string `method`, `pattern` and `role`, when a pattern does not start with `/` or has `*` anywhere but as its last segment, when `method` is not a string, or when `path` is not a string that starts with `/`.
3. A rule's method matches when it is `*` or equals `method` without regard to letter case.
4. The path is cut at its first `?` or `#` and split on `/`; in each segment, a `;` and everything after it (a path parameter) is removed.
5. Then the empty and `.` segments are dropped, and a `..` segment drops the segment before it (at the top, there is none to drop).
6. A pattern is split on `/` and its empty segments dropped; a segment `*` matches all the remaining path segments, none included; a segment that starts with `:` matches any one path segment; any other segment matches only the same text, letter case counting.
7. A pattern matches when its segments match the path's segments in order with none of either left over.
8. The path is not percent-decoded.
