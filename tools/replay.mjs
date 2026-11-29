// The whole-tree check's run_cmd, stage one over the merged tree (`node tools/replay.mjs`, run in the working tree: the
// head with every landed proof in it). House code, as tools/run.mjs is: it runs every pocs/*.json of the tree, in name
// order, exactly as run.mjs runs one proof (each call in a child process of its own under the step budget), and writes
// <output>/result.json ($MAKEFUN_OUTPUT_DIR, or ./out on a local run):
//
//   {schema: makefun/seeded-hunt-replay/v1, proofs: [{path, fn, args, src_sha256, outcome}]}
//
// A file there that is no proof (run.mjs parseProof) is listed with fn, args, src_sha256 and outcome null: it proves
// nothing, and the tree's verifier (tools/verify-tree.mjs) passes over it. It exits 0 once the file is written.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { outputDir, parseProof, runProof } from './run.mjs';

export const REPLAY_SCHEMA = 'makefun/seeded-hunt-replay/v1';
export const POCS = 'pocs';

/** Every proof of the tree under `root`, run: the replay's `proofs`. */
export async function replayTree(root) {
  const dir = join(root, POCS);
  const names = existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith('.json')).map((e) => e.name).sort() : [];
  const proofs = [];
  for (const name of names) {
    const path = `${POCS}/${name}`;
    const proof = parseProof(readFileSync(join(dir, name)));
    if (!proof.ok) {
      proofs.push({ path, fn: null, args: null, src_sha256: null, outcome: null });
      continue;
    }
    proofs.push({ path, ...(await runProof(root, proof)) });
  }
  return proofs;
}

async function main() {
  if (process.argv.length > 2) {
    process.stderr.write('usage: node tools/replay.mjs\n');
    process.exit(1);
  }
  const root = process.cwd();
  const proofs = await replayTree(root);
  const out = outputDir(root);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'result.json'), `${JSON.stringify({ schema: REPLAY_SCHEMA, proofs })}\n`);
  process.stdout.write(`replayed ${proofs.length} file(s) under ${POCS}/, ${proofs.filter((p) => p.outcome === null).length} of them no proof\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
