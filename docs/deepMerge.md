# deepMerge(a, b)

Merges one JSON object over another, at every depth, into a new object.

1. `deepMerge(a, b)` returns a new object: `b` merged over `a`.
2. It throws a TypeError when `a` or `b` is not a plain object (an array or `null` is not one).
3. Every own key of `a` is copied to the result; then each own key of `b` is merged in: when the result's value and `b`'s value for the key are both plain objects, the two are merged the same way, at any depth, and otherwise a copy of `b`'s value replaces the result's.
4. Arrays are copied whole, never merged.
5. A key named `__proto__`, `constructor` or `prototype` is never copied or merged, at any depth, from `a` or from `b`, and nothing under it is read.
6. The call changes nothing it was given and nothing shared: not `a`, not `b`, and not `Object.prototype`.
7. A value inside more than 64 nested objects and arrays, `a` or `b` itself counted, throws a RangeError.
