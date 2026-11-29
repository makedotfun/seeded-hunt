# verifyToken(token, key, now)

Checks a signed token (a JSON Web Token signed with HMAC-SHA256) and returns its payload.

1. `verifyToken(token, key, now)` returns the token's payload, a JSON object, when the token is good at time `now`; otherwise it throws.
2. It throws a TypeError when `token` is not a string, `key` is not a non-empty string, or `now` is not a finite number (seconds).
3. A token is three base64url parts (`A` to `Z`, `a` to `z`, `0` to `9`, `-` and `_`, with no padding) joined by `.`; anything else throws an error named `TokenInvalid`.
4. The first two parts must decode to JSON objects, the header and the payload; otherwise `TokenInvalid`.
5. The header's `alg` must be exactly `HS256`, whatever else the token says; any other value, `none` included, throws `TokenInvalid`.
6. The third part must decode to exactly the 32 bytes of HMAC-SHA256, keyed by the UTF-8 bytes of `key`, over the first two parts as written with the `.` between them; anything else throws `TokenInvalid`.
7. A payload `exp` or `nbf` that is present but not a number throws `TokenInvalid`.
8. With `exp`, the token has expired from the instant `now` reaches `exp`: `now >= exp` throws `TokenExpired`.
9. With `nbf`, `now < nbf` throws `TokenNotYetValid`.
10. The checks run in the order of sentences 2 to 9, and the first that fails names the error.
