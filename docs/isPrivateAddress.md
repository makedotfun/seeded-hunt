# isPrivateAddress(host)

Tells whether a host names this machine or a private network, in any spelling an address can take.

1. `isPrivateAddress(host)` returns `true` when `host` is `localhost` or an IP address in a private range (sentences 7 and 8), and `false` for anything else, other host names included.
2. It throws a TypeError when `host` is not a string.
3. Letter case does not matter, and `localhost` and `localhost.` are private.
4. Square brackets around the whole host are removed first; in a host that holds `:`, a zone (`%` and everything after it) is removed too.
5. A host with no `:` is read as IPv4 the way `inet_aton` reads it: one to four parts split by `.`, each decimal, octal (a leading `0`) or hexadecimal (a leading `0x` or `0X` and at least one hex digit); every part but the last is one byte, and the last fills the bytes that remain.
6. A host that holds `:` is read as IPv6: eight groups of one to four hex digits split by `:`, one `::` standing for one or more groups of zero, and the last 32 bits may be written as four decimal bytes split by `.`, without leading zeros.
7. The private IPv4 ranges are 0.0.0.0/8, 10.0.0.0/8, 100.64.0.0/10, 127.0.0.0/8, 169.254.0.0/16, 172.16.0.0/12 and 192.168.0.0/16.
8. The private IPv6 addresses are `::` and `::1`, the ranges fc00::/7 and fe80::/10, and an IPv4-mapped address (::ffff:0:0/96) whose IPv4 address is private by sentence 7.
