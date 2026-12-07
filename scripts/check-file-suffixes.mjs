// Enforces the module layout of CLAUDE.md §3 inside apps/api/src/modules:
//   <module>/<layer>/<role folder>/<name>.<suffix>.ts, suffix <-> role folder in both directions,
//   index.ts as the only suffix-less file (one per layer), <module>.errors.ts in domain/,
//   *.factory.ts directly in infrastructure/, <module>.module.ts at the module root.
// Specs sit next to the file they test. __probes__ folders are skipped.
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = 'apps/api/src/modules';
const LAYERS = {
  domain: {
    entities: 'entity',
    'value-objects': 'vo',
    policies: 'policy',
    queries: 'query',
    repositories: 'repository.interface',
    interfaces: 'interface',
  },
  application: { services: 'service', interfaces: 'interface' },
  infrastructure: {
    repositories: 'repository',
    'read-models': 'read-model',
    providers: 'adapter',
    schedulers: 'scheduler',
  },
  presentation: { controllers: 'controller', dto: 'dto', mappers: 'mapper' },
};
const LAYER_ROOT_FILES = {
  domain: (moduleName, base) => base === `${moduleName}.errors.ts`,
  application: () => false,
  infrastructure: (_moduleName, base) => base.endsWith('.factory.ts'),
  presentation: () => false,
};
const ALL_SUFFIXES = [
  ...new Set(Object.values(LAYERS).flatMap((folders) => Object.values(folders))),
].toSorted((a, b) => b.length - a.length);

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

function suffixOf(base) {
  const stem = base.slice(0, -3);
  return ALL_SUFFIXES.find((suffix) => stem.endsWith(`.${suffix}`)) ?? null;
}

const folderFor = (folders, suffix) =>
  Object.keys(folders).find((name) => folders[name] === suffix);

function checkLayerRootFile(file, moduleName, layer, base, suffix) {
  if (base === 'index.ts' || LAYER_ROOT_FILES[layer](moduleName, base)) return null;
  if (suffix === null)
    return `${file}: only index.ts may sit directly in ${layer}/ without a suffix`;
  const folder = folderFor(LAYERS[layer], suffix);
  return folder === undefined
    ? `${file}: ".${suffix}" does not belong in ${layer}/`
    : `${file}: ".${suffix}" files live in ${layer}/${folder}/`;
}

function checkRoleFile(file, layer, folder, suffix) {
  const folders = LAYERS[layer];
  if (!Object.hasOwn(folders, folder)) return `${file}: unknown folder "${folder}" in ${layer}/`;
  if (suffix === null)
    return `${file}: files in ${layer}/${folder}/ end with .${folders[folder]}.ts`;
  if (suffix === folders[folder]) return null;
  const expected = folderFor(folders, suffix) ?? '?';
  return `${file}: ".${suffix}" belongs in ${layer}/${expected}/, found in ${layer}/${folder}/`;
}

function checkFile(file) {
  const parts = path.relative(ROOT, file).split(path.sep);
  const [moduleName, layer, ...rest] = parts;
  const base = parts.at(-1).replace(/\.spec\.ts$/, '.ts');

  if (parts.length === 2) {
    return base === `${moduleName}.module.ts`
      ? null
      : `${file}: only ${moduleName}.module.ts may sit at the module root`;
  }
  if (!Object.hasOwn(LAYERS, layer)) return `${file}: unknown layer "${layer}"`;
  const suffix = suffixOf(base);
  if (rest.length === 1) return checkLayerRootFile(file, moduleName, layer, base, suffix);
  if (rest.length !== 2) return `${file}: at most one role folder below ${layer}/`;
  return checkRoleFile(file, layer, rest[0], suffix);
}

const files = existsSync(ROOT) ? listTypeScriptFiles(ROOT) : [];
const problems = files.map((file) => checkFile(file)).filter((problem) => problem !== null);

if (problems.length > 0) {
  console.error('File suffix check failed:');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`file suffixes ok (${files.length} files under ${ROOT})`);
