# rateWindow(events, now, max, ms)

A sliding-window rate limit: tells whether one more request may go now.

1. `rateWindow(events, now, max, ms)` returns `true` when one more request at time `now` is allowed, and `false` when it is not; `events` are the times of the requests already allowed, in milliseconds like `now`.
2. It throws a TypeError when `events` is not an array of finite numbers, `now` is not a finite number, `max` is not an integer of at least 0, or `ms` is not an integer of at least 1.
3. The window is the last `ms` milliseconds before `now`: an event at `now - ms` or earlier has left it, and an event after `now - ms` is inside it.
4. An event later than `now` is inside the window too.
5. The request is allowed when fewer than `max` events are inside the window.
