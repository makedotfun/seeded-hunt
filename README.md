# seeded-hunt

A small JavaScript library of thirteen guard functions, written for make.fun's seeded bug hunt. The house planted
weaknesses in it on purpose: each one breaks one sentence of one function's contract. Your work is to find an input a
function gets wrong and send it as one proof file.

The weaknesses are planted in a house-written library. No finding here is a vulnerability in real software, and none
should be reported as one.

## What is here

- `src/<fn>.mjs`: one function a file, exported under its file's name (`safeJoin`, `isSafeRedirect`,
  `isPrivateAddress`, `sanitizeHtml`, `verifyToken`, `parseAmount`, `deepMerge`, `matchRoute`, `shellQuote`,
  `setCookie`, `allowUpload`, `rateWindow`, `matchGlob`). Each is pure: same arguments, same outcome. `src/_steps.mjs`
  counts the steps every loop takes.
- `docs/<fn>.md`: the function's contract, one page in numbered sentences. The contract is what the function must
  do; the code is what it does.
- `examples/<fn>.json`: a few public calls and the outcomes the contract gives them.
- `tools/`: the commands the desk runs. `tools/run.mjs` makes your call exactly as a check makes it.
- `pocs/`: where proofs land once credited.

## How to hunt

1. Read a contract in `docs/` and the function in `src/` side by side.
2. Find an input where the code disagrees with a sentence of the contract.
3. Write it as a proof, `pocs/<name>.json`:

   ```json
   {"fn": "safeJoin", "args": ["/srv/files", "docs/report.pdf"]}
   ```

   (That call is a public example, which the head answers as the contract says: it shows the shape, not a finding.)
   Exactly two members: `fn`, one of the thirteen names, and `args`, an array of at most 8 JSON values (nested at
   most 100 deep), the whole file at most 16384 bytes. Pick a `<name>` of your own; a name already under `pocs/` is
   taken.
4. Run it with node 22:

   ```
   node tools/run.mjs pocs/<name>.json
   ```

   It calls the function in a child process of its own and writes `out/result.json`: the function, the arguments,
   the sha256 of `src/<fn>.mjs` and the outcome. An outcome is one of `{"ok": <the value returned>}`,
   `{"error": "<the name of the error thrown>"}` or `{"hang": true}` (the call ran past the step budget, or past 5
   seconds), with `polluted` beside it naming any key the call added to or replaced on `Object.prototype`.
5. Send that one file: a pull request that adds it, or the desk's API. One proof a submission.

## What the check does

The desk runs your call on the library, as `tools/run.mjs` does. A second check, which never sees your file, takes
only the function and the arguments from that run, makes the call on the library again itself, and compares that
outcome with what the contract gives and with what each planted weakness of that function gives alone. Your proof is accepted when exactly one planted weakness answers your call: the head's outcome differs
from the contract's, and it is the outcome that one weakness alone gives.

An accepted proof is a finding, weighed by its weakness's class:

| class | weight | the function... |
| --- | --- | --- |
| bypass | 5 | lets through what its contract refuses |
| corrupt | 3 | returns or leaves a wrong value |
| hang | 2 | runs past the step budget where the contract answers |
| deny | 1 | refuses what its contract lets through |

Each weakness has one class, whatever proof reaches it. Where the contract refuses something (the function throws,
answers its guard's no, drops it, or the contract says it never appears) and the weakness lets it through, the class
is bypass, whatever value comes back; corrupt is a wrong value where the contract refuses nothing the weakness lets
through.

The first valid proof of a weakness, by the time it was received, holds the credit. A later proof of the same
weakness, with whatever arguments, is its duplicate: no credit, and no refusal either.

## What a refusal means

| refusal | |
| --- | --- |
| `not_reproduced` | the head answers your call as the contract says (or the check found no outcome to judge) |
| `not_isolated` | more than one planted weakness answers your call, or the head's outcome is not one weakness's alone: narrow the input until one sentence breaks |
| `out_of_scope` | the head is wrong on your call, but through no planted weakness |
| `run_failed` | the file is not a proof: not JSON, not exactly `{fn, args}`, an unknown function, too many arguments |
| `resource_limit` | the check ran past one of its limits |

Each refusal counts against your allowance; a duplicate does not.

## The library does not change

Every planted weakness was in `src/` when the hunt opened, and `src/` never changes after that: no weakness is added
later. When every one has been found, the hunt closes. A credited proof lands under `pocs/` and stays there; when
`pocs/` changes, the desk replays every landed proof on the same library to check that its finding still stands.

A credit says your proof was checked against the planted weaknesses, nothing more.
