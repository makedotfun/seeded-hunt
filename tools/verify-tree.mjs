// The whole-tree check's verify_cmd (`node tools/verify-tree.mjs`), stage two over the merged tree, run by the desk's
// trusted stage in the image's own /base. It reads $MAKEFUN_INPUT_DIR (the desk's /input):
//
//   job.json          {mode: 'tree', units: [{id, key, expect}], result_path, ...}: every landed finding's unit, each
//                     with its prepared.private.expect (the answer key it was credited under)
//   export/<result>   what tools/replay.mjs wrote in stage one: every proof of the tree run on the head
//
// As verify.mjs does, it takes from the export only each proof's `fn` and `args` and the source digest stage one says
// it ran, and calls the head itself from this image's own /base: the library never moves, so the head's src/ is /base's.
// A unit's weakness is the one of its own key whose finding key (`F-` and the first 32 hex of the sha256 of its id,
// findingKeyOf below, the desk's own rule) is the unit's key. The unit holds when some exported proof isolates that
// weakness on the head under that key, by tools/verify.mjs's rule (judgeProof: ACCEPTED naming that id). It prints the
// two machine lines and exits as verify.mjs does:
//
//   every unit holds, or the tree holds no unit                         ACCEPTED
//   one or more do not                                                  REJECTED not_reproduced, the MANIFEST's
//                                                                       `rejected_units` naming each by its id
//   a job or a key it cannot read, a unit whose key names no weakness   FAULT expect_invalid
//   of its own key, a proof whose source digest is not /base's, or a
//   /base a key does not know
//
// The MANIFEST names counts, the keys' sha256 and the result's: no source and no weakness's id.

import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { canonical } from './lib.mjs';
import { REPLAY_SCHEMA } from './replay.mjs';
import { createJudge, finish, keyIssue, proofOf, readJson, scratchDir, sha256 } from './verify.mjs';

export const TREE_MANIFEST_SCHEMA = 'makefun/seeded-hunt-verify-tree/v1';
export const FINDING_KEY_PREFIX = 'F-';

/** A finding unit's key for a weakness's id: `F-` and the first 32 hex of the sha256 of the id, as the desk keys one. */
export function findingKeyOf(id) {
  return `${FINDING_KEY_PREFIX}${sha256(id).slice(0, 32)}`;
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The replay's proofs read off the export: those it can judge (the rest prove nothing). Null when it is off its shape. */
export function replayProofsOf(value) {
  if (!isObject(value) || value.schema !== REPLAY_SCHEMA || !Array.isArray(value.proofs)) return null;
  return value.proofs.map(proofOf).filter((p) => p !== null);
}

async function main() {
  const IN = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const manifest = { schema: TREE_MANIFEST_SCHEMA, units: null, proofs: null, held: null, key_sha256: [], result_sha256: null };
  let job;
  try {
    job = readJson(join(IN, 'job.json')).value;
  } catch (e) {
    process.stderr.write(`verify-tree: ${e instanceof Error ? e.message : String(e)}\n`);
    return finish(manifest, 'FAULT', 'expect_invalid', 'the job could not be read');
  }
  if (!isObject(job) || job.mode !== 'tree' || !Array.isArray(job.units)) return finish(manifest, 'FAULT', 'expect_invalid', "the job is not a whole-tree check's");
  manifest.units = job.units.length;
  const units = [];
  const keys = new Set();
  for (const u of job.units) {
    if (!isObject(u) || typeof u.id !== 'string' || typeof u.key !== 'string') return finish(manifest, 'FAULT', 'expect_invalid', 'a unit of the job is not {id, key, expect}');
    const issue = keyIssue(u.expect);
    if (issue !== null) return finish(manifest, 'FAULT', 'expect_invalid', `unit ${u.key}: ${issue}`);
    const bug = u.expect.bugs.find((b) => findingKeyOf(b.id) === u.key);
    if (bug === undefined) return finish(manifest, 'FAULT', 'expect_invalid', `unit ${u.key} names no weakness of its own key`);
    keys.add(sha256(canonical(u.expect)));
    units.push({ id: u.id, key: u.key, expect: u.expect, bug });
  }
  manifest.key_sha256 = [...keys].sort();
  if (units.length === 0) {
    manifest.held = 0;
    return finish(manifest, 'ACCEPTED', null, 'the tree holds no landed finding to check');
  }
  // Everything below reads the export: what it cannot read proves nothing, and every unit is then unheld.
  let proofs = null;
  try {
    const read = readJson(join(IN, 'export', String(job.result_path ?? 'result.json')));
    manifest.result_sha256 = read.sha256;
    proofs = replayProofsOf(read.value);
  } catch (e) {
    process.stderr.write(`verify-tree: ${e instanceof Error ? e.message : String(e)}\n`);
  }
  proofs ??= [];
  manifest.proofs = proofs.length;
  const judge = createJudge(scratchDir('verify-tree'));
  const rejected = [];
  for (const unit of units) {
    let holds = false;
    for (const proof of proofs.filter((p) => p.fn === unit.bug.fn)) {
      const v = await judge.judgeProof(unit.expect, proof);
      if (v.outcome === 'FAULT') return finish(manifest, 'FAULT', 'expect_invalid', `unit ${unit.key}: ${v.detail}`);
      if (v.outcome === 'ACCEPTED' && v.bug.id === unit.bug.id) {
        holds = true;
        break;
      }
    }
    if (!holds) rejected.push(unit.id);
  }
  manifest.held = units.length - rejected.length;
  if (rejected.length === 0) return finish(manifest, 'ACCEPTED', null, `every one of the ${units.length} landed finding(s) is still isolated by a landed proof`);
  manifest.rejected_units = rejected;
  return finish(manifest, 'REJECTED', 'not_reproduced', `${rejected.length} of the ${units.length} landed finding(s) are isolated by no landed proof on this head`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e) => {
    process.stderr.write(`verify-tree: ${e instanceof Error ? e.stack : String(e)}\n`);
    process.exitCode = 3;
  });
}
