// Enforces nest-style file suffixes per layer inside apps/api/src/modules.
// A suffix pins the layer (entity -> domain, repository -> infrastructure, ...) and a layer
// accepts only its own suffixes. Specs sit next to the file they test. Probes are skipped.
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = 'apps/api/src/modules';
const LAYER_SUFFIXES = {
  domain: ['entity', 'vo', 'errors', 'interface', 'policy'],
  application: ['service'],
  infrastructure: ['repository', 'adapter'],
  presentation: ['controller', 'dto', 'plugin'],
};
const SUFFIX_LAYER = Object.fromEntries(
  Object.entries(LAYER_SUFFIXES).flatMap(([layer, suffixes]) =>
    suffixes.map((suffix) => [suffix, layer]),
  ),
);

function listTypeScriptFiles(directory, out = []) {
  for (const name of readdirSync(directory)) {
    const full = path.join(directory, name);
    if (statSync(full).isDirectory()) {
      if (name !== '__probes__') listTypeScriptFiles(full, out);
    } else if (name.endsWith('.ts')) {
      out.push(full);
    }
  }
  return out;
}

function checkFile(file) {
  // <module>/<layer>/.../<name>.<suffix>.ts or <module>/<module>.module.ts
  const parts = path.relative(ROOT, file).split(path.sep);
  const base = parts.at(-1).replace(/\.spec\.ts$/, '.ts');
  const nameParts = base.slice(0, -3).split('.');
  const suffix = nameParts.length > 1 ? nameParts.at(-1) : null;
  const [moduleName, layer] = parts;

  if (parts.length === 2) {
    return base === `${moduleName}.module.ts`
      ? null
      : `${file}: only ${moduleName}.module.ts may sit at the module root`;
  }
  if (!Object.hasOwn(LAYER_SUFFIXES, layer)) {
    return `${file}: unknown layer "${layer}"`;
  }
  if (suffix === null) {
    return `${file}: file needs a layer suffix (${LAYER_SUFFIXES[layer].join(', ')})`;
  }
  const expectedLayer = SUFFIX_LAYER[suffix];
  if (expectedLayer === undefined) {
    return `${file}: unknown suffix ".${suffix}"`;
  }
  if (expectedLayer !== layer) {
    return `${file}: ".${suffix}" belongs in ${expectedLayer}/, found in ${layer}/`;
  }
  return null;
}

const files = existsSync(ROOT) ? listTypeScriptFiles(ROOT) : [];
const problems = files.map((file) => checkFile(file)).filter((problem) => problem !== null);

if (problems.length > 0) {
  console.error('File suffix check failed:');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`file suffixes ok (${files.length} files under ${ROOT})`);
