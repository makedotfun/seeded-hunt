// The campaign's verify_cmd, stage two of a check (`node tools/verify.mjs`), run by the desk's trusted stage in the
// image's own /base: it is never handed the proof, only what stage one exported and the answer key. It reads
// $MAKEFUN_INPUT_DIR (the desk's /input):
//
//   expect.json       the answer key (makefun/seeded-hunt-key/v2, the house's, never in this repository): each
//                     function's clean reference source and the step counter's (`functions`, `steps`), each planted
//                     weakness as one text edit of its function's reference (`bugs`: id, fn, class, find, replace),
//                     the sha256 of each src/<fn>.mjs of the one head the key is for (`src_sha256`), and the step
//                     budget and backstop the key was made under (`budget`)
//   job.json          the desk's job: result_path among it
//   export/<result>   what tools/run.mjs wrote in stage one: {schema, fn, args, src_sha256, outcome}
//
// THE EXPORT IS THE SUBMISSION'S, so this stage believes nothing in it but data: it takes the proof's `fn` and `args`
// and the source digest stage one says it ran, and never its `outcome`. The library never moves (a hunt's pool is fixed
// when it is posted), so the head's src/<fn>.mjs IS this image's own /base/src/<fn>.mjs (BASE, the directory above
// tools/): this stage calls the head itself, from there, exactly as it calls the reference and the variants.
//
// THE RULE. The live weaknesses are the key's bugs of the proof's function: every one. It writes the reference and each
// single-weakness variant of the function under $MAKEFUN_OUTPUT_DIR, calls each, and the head from BASE, on the proof's
// arguments in a child process of its own (tools/lib.mjs callIsolated, the step budget stage one ran under), and
// decides:
//
//   the export holds no proof it can read, or the head's outcome equals the reference's     REJECTED not_reproduced
//   no variant differs from the reference                                                    REJECTED out_of_scope
//   two or more differ, or exactly one differs and the head's outcome is not that one's      REJECTED not_isolated
//   exactly one differs and the head's outcome equals it                                     ACCEPTED, dedup_key the
//                                                                                            weakness's id, measured_class
//                                                                                            its class
//   a key it cannot read, a budget other than this image's, an export whose source digest    FAULT expect_invalid
//   is not BASE's (a head whose code moved is not one this campaign checks), or a BASE the
//   key does not know
//
// It prints exactly two machine lines on stdout, MANIFEST then VERDICT (each the word, a space and one JSON object),
// exiting 0 ACCEPTED, 1 REJECTED, 3 FAULT. The MANIFEST names the function, the key's and the result's sha256, the head
// digest and counts: no source, and no weakness's id but the accepted one. Diagnostics go to stderr.
// tools/verify-tree.mjs judges each landed proof of the whole-tree check by the same rule (judgeProof).

import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { callIsolated, canonical, FUNCTIONS, sameOutcome, STEP_BUDGET, WALL_MS } from './lib.mjs';
import { nestsPast, PROOF_MAX_ARGS, PROOF_MAX_DEPTH, RESULT_SCHEMA, sourceDigest } from './run.mjs';

export const KEY_SCHEMA = 'makefun/seeded-hunt-key/v2';
export const MANIFEST_SCHEMA = 'makefun/seeded-hunt-verify/v2';
/** Calls in flight at once: each is a node child process. */
export const VERIFY_CONCURRENCY = 2;
/** The image's own /base: this repository, the directory above tools/. The head is its src/. */
export const BASE = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const SHA_RE = /^[0-9a-f]{64}$/;
const CLASS_RE = /^[a-z][a-z0-9_]{0,63}$/;
const EXIT = { ACCEPTED: 0, REJECTED: 1, FAULT: 3 };

export function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Why `key` is not an answer key this verifier reads, or null when it is one. */
export function keyIssue(key) {
  if (!isObject(key) || key.schema !== KEY_SCHEMA) return `the key is not ${KEY_SCHEMA}`;
  if (!isObject(key.budget) || key.budget.steps !== STEP_BUDGET || key.budget.wall_ms !== WALL_MS) {
    return `the key was made under another step budget or backstop than this image's (${STEP_BUDGET} steps, ${WALL_MS} ms)`;
  }
  if (!isObject(key.steps) || typeof key.steps.source !== 'string') return 'the key holds no step counter source';
  if (!isObject(key.functions)) return 'the key holds no functions';
  for (const [fn, f] of Object.entries(key.functions)) {
    if (!FUNCTIONS.includes(fn)) return `the key names ${JSON.stringify(fn)}, no function of this library`;
    if (!isObject(f) || typeof f.source !== 'string') return `the key holds no reference source of ${fn}`;
  }
  if (!Array.isArray(key.bugs) || key.bugs.length === 0) return 'the key holds no weaknesses';
  const ids = new Set();
  for (const b of key.bugs) {
    if (!isObject(b) || typeof b.id !== 'string' || b.id.length === 0 || b.id.length > 200) return 'a weakness has no id';
    if (ids.has(b.id)) return 'two weaknesses share an id';
    ids.add(b.id);
    if (typeof b.fn !== 'string' || !Object.hasOwn(key.functions, b.fn)) return 'a weakness names a function the key holds no reference of';
    if (typeof b.class !== 'string' || !CLASS_RE.test(b.class)) return 'a weakness has no class';
    if (typeof b.find !== 'string' || b.find.length === 0 || typeof b.replace !== 'string') return 'a weakness is not one text edit';
  }
  if (!isObject(key.src_sha256)) return 'the key holds no head digests';
  for (const [fn, d] of Object.entries(key.src_sha256)) {
    if (!Object.hasOwn(key.functions, fn) || typeof d !== 'string' || !SHA_RE.test(d)) return `the head's digest of ${fn} is off its shape`;
  }
  return null;
}

/**
 * `source` with each edit applied at the one place its `find` occurs (the house's build applies the same rule): throws
 * when a find is not there exactly once or two edits overlap.
 */
export function applyEdits(source, edits) {
  const spans = edits
    .map((edit) => {
      const at = source.indexOf(edit.find);
      if (at === -1 || source.indexOf(edit.find, at + 1) !== -1) throw new Error(`an edit of ${edit.fn} does not occur exactly once in its reference`);
      return { start: at, end: at + edit.find.length, edit };
    })
    .sort((x, y) => x.start - y.start);
  for (let i = 1; i < spans.length; i++) if (spans[i].start < spans[i - 1].end) throw new Error(`two edits of ${spans[i].edit.fn} overlap`);
  let out = '';
  let from = 0;
  for (const span of spans) {
    out += source.slice(from, span.start) + span.edit.replace;
    from = span.end;
  }
  return out + source.slice(from);
}

/** The export's result as run.mjs writes it, read as data (proofOf), or null when it is off that shape. */
export function resultOf(value) {
  if (!isObject(value) || value.schema !== RESULT_SCHEMA) return null;
  return proofOf(value);
}

/**
 * What this stage takes from one exported run: {fn, args, src_sha256}, the proof's data and the source digest stage one
 * says it ran, or null when the run is off its shape. Never its `outcome`: the head's outcome is this stage's own call.
 */
export function proofOf(p) {
  if (!isObject(p)) return null;
  if (typeof p.fn !== 'string' || !FUNCTIONS.includes(p.fn) || !Array.isArray(p.args) || p.args.length > PROOF_MAX_ARGS) return null;
  if (typeof p.src_sha256 !== 'string' || !SHA_RE.test(p.src_sha256) || nestsPast(p.args, PROOF_MAX_DEPTH)) return null;
  return { fn: p.fn, args: p.args, src_sha256: p.src_sha256 };
}

/**
 * A judge over libraries written under `scratch` and the head at `base` (this image's /base): each library (a
 * function's source with the step counter) is written once, at a directory named by its digest, and each call made once
 * (memoised by library, function and arguments), at most VERIFY_CONCURRENCY at a time.
 */
export function createJudge(scratch, base = BASE) {
  const libraries = new Map();
  const memo = new Map();
  const digests = new Map();
  const queue = [];
  let running = 0;
  const pump = () => {
    while (running < VERIFY_CONCURRENCY && queue.length > 0) {
      const job = queue.shift();
      running += 1;
      callIsolated(job.root, job.fn, job.args)
        .then(job.done)
        .finally(() => {
          running -= 1;
          pump();
        });
    }
  };
  const library = (fn, source, steps) => {
    const digest = sha256(`${fn}\0${source}\0${steps}`);
    if (!libraries.has(digest)) {
      const root = join(scratch, `lib-${digest.slice(0, 32)}`);
      mkdirSync(join(root, 'src'), { recursive: true });
      writeFileSync(join(root, 'src', `${fn}.mjs`), source);
      writeFileSync(join(root, 'src', '_steps.mjs'), steps);
      libraries.set(digest, root);
    }
    return { root: libraries.get(digest), digest };
  };
  const queued = (k, root, fn, args) => {
    if (!memo.has(k)) memo.set(k, new Promise((done) => {
      queue.push({ root, fn, args, done });
      pump();
    }));
    return memo.get(k);
  };
  const call = (fn, source, steps, args) => {
    const lib = library(fn, source, steps);
    return queued(`${lib.digest}:${canonical(args)}`, lib.root, fn, args);
  };
  /** The head's call: `fn` of `base`'s own src/, never anything the export says it gave. */
  const callHead = (fn, args) => queued(`head:${fn}:${canonical(args)}`, base, fn, args);
  /** sha256 of `base`'s src/<name>, or null when it cannot be read. */
  const baseDigest = (name) => {
    if (!digests.has(name)) {
      let d = null;
      try {
        d = name === '_steps' ? sha256(readFileSync(join(base, 'src', '_steps.mjs'))) : sourceDigest(base, name);
      } catch {
        d = null;
      }
      digests.set(name, d);
    }
    return digests.get(name);
  };

  /**
   * One exported run ({fn, args, src_sha256}) judged under `key` (keyIssue null), the head called here from `base`:
   * {outcome, reason_class, detail, bug, counts}, `bug` the isolated weakness on ACCEPTED and null otherwise, `counts`
   * {live, differing} as far as they were reached.
   */
  async function judgeProof(key, proof) {
    const counts = { live: null, differing: null };
    const fault = (detail) => ({ outcome: 'FAULT', reason_class: 'expect_invalid', detail, bug: null, counts });
    if (!Object.hasOwn(key.functions, proof.fn)) return fault(`the key holds no reference of ${proof.fn}`);
    const here = baseDigest(proof.fn);
    if (here === null) return fault(`this image's /base holds no readable src/${proof.fn}.mjs`);
    if (proof.src_sha256 !== here) return fault(`the export ran a ${proof.fn} whose source is not this image's /base: a head whose code moved is not one this campaign checks`);
    if (key.src_sha256[proof.fn] !== here) return fault(`the key knows no head whose ${proof.fn} has this image's source`);
    const steps = key.steps.source;
    if (baseDigest('_steps') !== sha256(steps)) return fault("this image's step counter is not the key's");
    const live = key.bugs.filter((b) => b.fn === proof.fn);
    counts.live = live.length;
    const reference = key.functions[proof.fn].source;
    let variants;
    try {
      variants = live.map((b) => applyEdits(reference, [b]));
      applyEdits(reference, live);
    } catch (e) {
      return fault(`the key's edits of ${proof.fn} cannot be applied: ${e.message}`);
    }
    const [h, r, ...outs] = await Promise.all([
      callHead(proof.fn, proof.args),
      call(proof.fn, reference, steps, proof.args),
      ...variants.map((v) => call(proof.fn, v, steps, proof.args)),
    ]);
    if (sameOutcome(h, r)) return { outcome: 'REJECTED', reason_class: 'not_reproduced', detail: `${proof.fn} gives its reference's outcome on these arguments`, bug: null, counts };
    const differing = live.map((b, i) => ({ b, o: outs[i] })).filter((x) => !sameOutcome(x.o, r));
    counts.differing = differing.length;
    if (differing.length === 0) return { outcome: 'REJECTED', reason_class: 'out_of_scope', detail: `${proof.fn} differs from its reference on these arguments, but through no planted weakness`, bug: null, counts };
    if (differing.length > 1) return { outcome: 'REJECTED', reason_class: 'not_isolated', detail: `${differing.length} planted weaknesses of ${proof.fn} answer these arguments, not one alone`, bug: null, counts };
    if (!sameOutcome(h, differing[0].o)) return { outcome: 'REJECTED', reason_class: 'not_isolated', detail: `the head's outcome is not the one planted weakness's alone`, bug: null, counts };
    const bug = differing[0].b;
    return { outcome: 'ACCEPTED', reason_class: null, detail: `the arguments reach one planted weakness of ${proof.fn} (${bug.class})`, bug, counts };
  }

  return { judgeProof };
}

/** The scratch the libraries are written under: $MAKEFUN_OUTPUT_DIR (the desk's /output), or a temp dir on a local run. */
export function scratchDir(name) {
  const out = process.env.MAKEFUN_OUTPUT_DIR;
  if (out === undefined) return mkdtempSync(join(tmpdir(), `seeded-hunt-${name}-`));
  const dir = join(out, name);
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** A JSON file's value and its bytes' sha256. Throws when it cannot be read or parsed. */
export function readJson(path) {
  const bytes = readFileSync(path);
  return { value: JSON.parse(bytes.toString('utf8')), sha256: createHash('sha256').update(bytes).digest('hex') };
}

/** Prints the two machine lines and sets the exit code. */
export function finish(manifest, outcome, reasonClass, detail, extra = {}) {
  process.stdout.write(`MANIFEST ${JSON.stringify(manifest)}\n`);
  process.stdout.write(`VERDICT ${JSON.stringify({ outcome, reason_class: reasonClass, detail, ...extra })}\n`);
  process.exitCode = EXIT[outcome];
}

async function main() {
  const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const manifest = { schema: MANIFEST_SCHEMA, fn: null, key_sha256: null, head_sha256: null, result_sha256: null, live: null, differing: null };
  let key;
  let job;
  try {
    key = readJson(join(IN, 'expect.json'));
    job = readJson(join(IN, 'job.json')).value;
  } catch (e) {
    process.stderr.write(`verify: ${e instanceof Error ? e.message : String(e)}\n`);
    return finish(manifest, 'FAULT', 'expect_invalid', 'the key or the job could not be read');
  }
  manifest.key_sha256 = key.sha256;
  const issue = keyIssue(key.value);
  if (issue !== null) return finish(manifest, 'FAULT', 'expect_invalid', issue);
  // Everything below reads the export, the submission's product: what it cannot read is a proof of nothing.
  let proof = null;
  try {
    const read = readJson(join(IN, 'export', String(job?.result_path ?? 'result.json')));
    manifest.result_sha256 = read.sha256;
    proof = resultOf(read.value);
  } catch (e) {
    process.stderr.write(`verify: ${e instanceof Error ? e.message : String(e)}\n`);
  }
  if (proof === null) return finish(manifest, 'REJECTED', 'not_reproduced', 'the export holds no proof to judge');
  manifest.fn = proof.fn;
  manifest.head_sha256 = proof.src_sha256;
  const judge = createJudge(scratchDir('verify'));
  const v = await judge.judgeProof(key.value, proof);
  Object.assign(manifest, v.counts);
  if (v.outcome === 'ACCEPTED') {
    manifest.finding = v.bug.id;
    manifest.class = v.bug.class;
    return finish(manifest, 'ACCEPTED', null, v.detail, { dedup_key: v.bug.id, measured_class: v.bug.class });
  }
  return finish(manifest, v.outcome, v.reason_class, v.detail);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e) => {
    // A verifier that exits without its lines is the desk's FAULT checker_fault: free, and visible to the house.
    process.stderr.write(`verify: ${e instanceof Error ? e.stack : String(e)}\n`);
    process.exitCode = 3;
  });
}
