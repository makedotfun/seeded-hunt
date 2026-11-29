# safeJoin(root, rel)

Joins a relative path to a root directory, refusing any path that would leave the root.

1. `safeJoin(root, rel)` returns a string: the absolute path that `rel` names under `root`.
2. It throws a TypeError when `root` is not a string that starts with `/`, or `rel` is not a string.
3. `root` is split on `/` and its empty and `.` segments are dropped; a `..` segment in `root` throws a TypeError.
4. `rel` is percent-decoded once before it is read: each `%` followed by two hex digits becomes the character with that code (0 to 255), and any other `%` stays as it is.
5. The decoded `rel` is split into segments on both `/` and `\`.
6. A decoded `rel` that holds the character U+0000 throws an error named `PathEscape`.
7. A decoded `rel` that starts with `/` or `\` throws `PathEscape`.
8. Empty and `.` segments of `rel` are skipped, `..` removes the last segment of `rel` kept so far, and a `..` with no segment of `rel` left to remove throws `PathEscape`.
9. The result is `/` followed by the segments of `root` and the kept segments of `rel`, joined by `/`.
10. The checks run in the order of sentences 2 to 8, and the first that fails names the error.
