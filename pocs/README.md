# pocs/

Credited proofs land here, one file a finding, each as it was sent: `pocs/<name>.json`, holding exactly
`{"fn": "<function>", "args": [...]}` (see ../README.md). A proof you send adds one new file here; a name already
taken is a file someone else's finding holds.

After every change to the library, every proof here is replayed on the new head (`node tools/replay.mjs`) to check
that its finding still stands.
