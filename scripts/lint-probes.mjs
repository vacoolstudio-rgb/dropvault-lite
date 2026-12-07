// Proves the architecture boundaries are enforced.
// Every `*.probe.ts` must be rejected by a boundaries rule (dependencies, external) or the
// node:crypto import restriction; every `*.allowed.probe.ts`
// (targets and positive controls) must lint clean. Exits non-zero otherwise.
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const eslintBin = path.join(process.cwd(), 'node_modules', 'eslint', 'bin', 'eslint.js');

const run = spawnSync(
  process.execPath,
  [eslintBin, '-c', 'eslint.probes.config.js', '--format', 'json', 'apps/api/src/**/*.probe.ts'],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
);
if (run.stdout.trim() === '') {
  console.error('lint:probes: eslint produced no output');
  process.exit(1);
}

const RULES = new Set(['boundaries/dependencies', 'boundaries/external', 'no-restricted-imports']);
const RULE = [...RULES].join(' | ');
const MIN_PROBES = 11;
const results = JSON.parse(run.stdout);
let failures = 0;
let rejected = 0;

for (const file of results) {
  const relativePath = path.relative(process.cwd(), file.filePath);
  const mustPass = relativePath.endsWith('.allowed.probe.ts');
  const boundaryErrors = file.messages.filter((message) => RULES.has(message.ruleId));
  const otherErrors = file.messages.filter((message) => !RULES.has(message.ruleId));

  if (mustPass) {
    if (file.messages.length === 0) {
      console.log(`  ok        ${relativePath}`);
    } else {
      failures += 1;
      console.log(`  FAIL      ${relativePath} (control must lint clean)`);
      for (const message of file.messages) {
        console.log(`              ${message.ruleId ?? 'parse'}: ${message.message}`);
      }
    }
    continue;
  }

  if (boundaryErrors.length > 0 && otherErrors.length === 0) {
    rejected += 1;
    console.log(`  rejected  ${relativePath}`);
    for (const message of boundaryErrors) console.log(`              ${message.message}`);
  } else {
    failures += 1;
    console.log(`  FAIL      ${relativePath} (expected only ${RULE} errors)`);
    for (const message of file.messages) {
      console.log(`              ${message.ruleId ?? 'parse'}: ${message.message}`);
    }
  }
}

if (rejected < MIN_PROBES) {
  console.error(`lint:probes: only ${rejected} probes rejected, expected at least ${MIN_PROBES}`);
  process.exit(1);
}
if (failures > 0) {
  console.error(`lint:probes: ${failures} probe(s) did not behave as expected`);
  process.exit(1);
}
console.log(`lint:probes: ${rejected} forbidden imports rejected, controls clean`);
