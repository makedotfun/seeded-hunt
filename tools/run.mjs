// The campaign's run_cmd, stage one of a check (`node tools/run.mjs`, run in the working tree: this repository's head
// with the submitted file laid over it). It is house code; the submission is data. It reads the one submitted proof,
// $MAKEFUN_INPUT_DIR/files/pocs/<name>.json (the desk's /input), or the path given as its argument on a local run:
//
//   node tools/run.mjs pocs/<name>.json
//
// A proof is a JSON object with exactly two members, `fn` (one of the library's functions, tools/lib.mjs FUNCTIONS) and
// `args` (an array of at most PROOF_MAX_ARGS JSON values, nested at most PROOF_MAX_DEPTH deep), in at most
// PROOF_MAX_BYTES bytes of UTF-8. Anything else exits 1 (the desk's `run_failed`) and writes nothing. Otherwise it
// takes the sha256 of src/<fn>.mjs (the head's source of that function), calls the function on the arguments in a child
// process of its own under the step budget (lib.mjs callIsolated: this process never calls a library function itself),
// and writes <output>/result.json, where <output> is $MAKEFUN_OUTPUT_DIR (the desk's /output) or ./out:
//
//   {schema: makefun/seeded-hunt-result/v1, fn, args, src_sha256, outcome}
//
// `outcome` is the call's outcome record (lib.mjs), for whoever reads the file; tools/verify.mjs never reads it: it
// takes `fn`, `args` and `src_sha256` and makes the call on this repository's src/ again itself. It exits 0 once the
// file is written, whatever the outcome.

import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { callIsolated, digestOf, FUNCTIONS, kindOf } from './lib.mjs';

export const RESULT_SCHEMA = 'makefun/seeded-hunt-result/v1';
/** The most bytes a proof file holds (the campaign's file_max_bytes). */
export const PROOF_MAX_BYTES = 16384;
/** The most arguments a proof passes. */
export const PROOF_MAX_ARGS = 8;
/** The deepest a proof's `args` may nest its arrays and objects (`args` itself is one deep). */
export const PROOF_MAX_DEPTH = 100;
/** Where the submitted proof is under the check's input directory. */
export const PROOF_DIR = join('files', 'pocs');

/** Whether a parsed JSON value nests its arrays and objects more than `max` deep, walked with a stack, never recursion. */
export function nestsPast(value, max) {
  const stack = [[value, 1]];
  while (stack.length > 0) {
    const [v, depth] = stack.pop();
    if (typeof v !== 'object' || v === null) continue;
    if (depth > max) return true;
    for (const x of Array.isArray(v) ? v : Object.values(v)) stack.push([x, depth + 1]);
  }
  return false;
}

/** A proof's bytes read as a proof: {ok: true, fn, args}, or {ok: false, why}. */
export function parseProof(bytes) {
  if (bytes.length > PROOF_MAX_BYTES) return { ok: false, why: `the proof is ${bytes.length} bytes, past ${PROOF_MAX_BYTES}` };
  let value;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, why: 'the proof is not JSON text' };
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, why: 'the proof is not a JSON object' };
  const keys = Object.keys(value).sort();
  if (keys.length !== 2 || keys[0] !== 'args' || keys[1] !== 'fn') return { ok: false, why: 'the proof is not exactly {"fn": ..., "args": [...]}' };
  if (typeof value.fn !== 'string' || !FUNCTIONS.includes(value.fn)) return { ok: false, why: `fn is not one of ${FUNCTIONS.join(', ')}` };
  if (!Array.isArray(value.args) || value.args.length > PROOF_MAX_ARGS) return { ok: false, why: `args is not an array of at most ${PROOF_MAX_ARGS} values` };
  if (nestsPast(value.args, PROOF_MAX_DEPTH)) return { ok: false, why: `args nests past ${PROOF_MAX_DEPTH} deep` };
  return { ok: true, fn: value.fn, args: value.args };
}

/** sha256 (hex) of the head's source of `fn`: the bytes of <root>/src/<fn>.mjs. */
export function sourceDigest(root, fn) {
  return createHash('sha256').update(readFileSync(join(root, 'src', `${fn}.mjs`))).digest('hex');
}

/** One proof run on the head under `root`: {fn, args, src_sha256, outcome}, the call in a child process. */
export async function runProof(root, proof) {
  const src_sha256 = sourceDigest(root, proof.fn);
  const outcome = await callIsolated(root, proof.fn, proof.args);
  return { fn: proof.fn, args: proof.args, src_sha256, outcome };
}

/** The output directory: $MAKEFUN_OUTPUT_DIR, or ./out on a local run. */
export function outputDir(root) {
  return process.env.MAKEFUN_OUTPUT_DIR ?? join(root, 'out');
}

function refuse(why) {
  process.stderr.write(`run.mjs: ${why}\n`);
  process.exit(1);
}

/** The submitted proof's path: the argument, else the one pocs/*.json under the check's input. */
function proofPath(argv) {
  if (argv.length > 1) refuse('usage: node tools/run.mjs [pocs/<name>.json]');
  if (argv.length === 1) return resolve(argv[0]);
  const dir = join(process.env.MAKEFUN_INPUT_DIR ?? '/input', PROOF_DIR);
  let names;
  try {
    names = readdirSync(dir).filter((n) => n.endsWith('.json'));
  } catch {
    refuse(`no submitted proof: ${dir} cannot be read`);
  }
  if (names.length !== 1) refuse(`the submission holds ${names.length} proofs under pocs/, not one`);
  return join(dir, names[0]);
}

async function main() {
  const root = process.cwd();
  const path = proofPath(process.argv.slice(2));
  let bytes;
  try {
    bytes = readFileSync(path);
  } catch {
    refuse(`the proof ${path} cannot be read`);
  }
  const proof = parseProof(bytes);
  if (!proof.ok) refuse(proof.why);
  const ran = await runProof(root, proof);
  const out = outputDir(root);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'result.json'), `${JSON.stringify({ schema: RESULT_SCHEMA, ...ran })}\n`);
  process.stdout.write(`${ran.fn}: ${kindOf(ran.outcome)} (outcome sha256 ${digestOf(ran.outcome)}), written to ${join(out, 'result.json')}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
