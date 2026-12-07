import eslint from '@eslint/js';
// eslint-disable-next-line import-x/default -- CJS plugin: module.exports is the default export under Node ESM interop
import eslintComments from '@eslint-community/eslint-plugin-eslint-comments';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import boundaries from 'eslint-plugin-boundaries';
import { flatConfigs as importXFlatConfigs } from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import promise from 'eslint-plugin-promise';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import { reactRefresh } from 'eslint-plugin-react-refresh';
import { configs as sonarjsConfigs } from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import { configs as tseslintConfigs } from 'typescript-eslint';

// Files never linted by `npm run lint`. `*.probe.ts` are linted by `npm run lint:probes` only.
export const ignores = ['**/node_modules/**', '**/dist/**', '**/coverage/**', '**/*.probe.ts'];

const tsconfigs = [
  'apps/api/tsconfig.json',
  'apps/web/tsconfig.json',
  'packages/contracts/tsconfig.json',
  'tsconfig.tools.json',
];

const API = 'apps/api/src';
const MODULES = `${API}/modules`;
const WEB = 'apps/web/src';
const webFiles = [`${WEB}/**/*.ts`, `${WEB}/**/*.tsx`];

// Selector helpers for eslint-plugin-boundaries policies.
const elementOf = (type) => ({ element: { type } });
const ownModule = (type) => ({
  element: { type, captured: { module: '{{from.element.captured.module}}' } },
});
const dependencyTo = (entity) => ({ to: entity });

const sqlTimeMessage = 'SQL takes time as a parameter from Clock, never now()/CURRENT_TIMESTAMP.';
const timeRules = {
  'no-restricted-properties': [
    'error',
    {
      object: 'Date',
      property: 'now',
      message: 'Time comes only from the Clock port (api) or useServerNow() (web).',
    },
  ],
  'no-restricted-syntax': [
    'error',
    {
      selector: 'NewExpression[callee.name="Date"][arguments.length=0]',
      message: 'new Date() reads the wall clock. Use the Clock port (api) or useServerNow() (web).',
    },
    {
      selector: String.raw`TemplateElement[value.raw=/\b(now\(\)|current_timestamp|localtimestamp|clock_timestamp|transaction_timestamp|statement_timestamp)\b/i]`,
      message: sqlTimeMessage,
    },
    {
      selector: String.raw`Literal[value=/\b(now\(\)|current_timestamp)\b/i]`,
      message: sqlTimeMessage,
    },
  ],
};

// Everything except the global ignores; reused by eslint.probes.config.js.
export const configs = [
  eslint.configs.recommended,
  ...tseslintConfigs.strictTypeChecked,
  ...tseslintConfigs.stylisticTypeChecked,
  unicorn.configs.recommended,
  sonarjsConfigs.recommended,
  importXFlatConfigs.recommended,
  importXFlatConfigs.typescript,
  promise.configs['flat/recommended'],
  {
    plugins: { '@eslint-community/eslint-comments': eslintComments },
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      parserOptions: { project: tsconfigs, tsconfigRootDir: import.meta.dirname },
    },
    settings: {
      'import-x/resolver-next': [
        createTypeScriptImportResolver({ project: tsconfigs, noWarnOnMultipleProjects: true }),
      ],
      // eslint-plugin-boundaries resolves imports through the legacy `import/resolver` key.
      'import/resolver': { typescript: { project: tsconfigs, noWarnOnMultipleProjects: true } },
    },
    rules: {
      // --- typing rules (CLAUDE.md §4) ---
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-check': false,
          minimumDescriptionLength: 10,
        },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // relaxed, see CLAUDE.md §4 "Rules turned off or relaxed"
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // --- time discipline (CLAUDE.md §2) ---
      ...timeRules,
      // --- general ---
      'no-console': 'error',
      eqeqeq: ['error', 'always'],
      '@eslint-community/eslint-comments/require-description': 'error',
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      '@eslint-community/eslint-comments/no-unused-disable': 'error',
      // --- imports ---
      'import-x/no-cycle': 'error',
      'import-x/no-default-export': 'error',
      'import-x/first': 'error',
      'import-x/newline-after-import': 'error',
      'import-x/no-duplicates': 'error',
      'import-x/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      // --- turned off or configured, see CLAUDE.md §4 ---
      'unicorn/prevent-abbreviations': 'off',
      'unicorn/name-replacements': 'off',
      'unicorn/no-null': 'off',
      'unicorn/filename-case': [
        'error',
        {
          cases: { kebabCase: true, pascalCase: true },
          ignore: [
            String.raw`\.(entity|vo|errors|interface|policy|query|service|repository|read-model|adapter|scheduler|factory|controller|dto|mapper|module|clock|schema|spec|test|probe|api|slice)\.tsx?$`,
          ],
        },
      ],
    },
  },

  // ---------- api: architecture boundaries ----------
  {
    files: [`${API}/**/*.ts`],
    languageOptions: { globals: globals.node },
    plugins: { boundaries },
    settings: {
      'boundaries/include': [`${API}/**/*`],
      // boundaries/external is the documented rule for package policies; its rename notice is noise here.
      'boundaries/legacy-warnings': false,
      // First matching descriptor wins (elements-single-match defaults to true), so order matters.
      'boundaries/elements': [
        {
          type: 'domain',
          pattern: `${MODULES}/*/domain`,
          capture: ['module'],
          partialMatch: false,
        },
        {
          type: 'application',
          pattern: `${MODULES}/*/application`,
          capture: ['module'],
          partialMatch: false,
        },
        {
          type: 'infrastructure',
          pattern: `${MODULES}/*/infrastructure`,
          capture: ['module'],
          partialMatch: false,
        },
        {
          type: 'presentation',
          pattern: `${MODULES}/*/presentation`,
          capture: ['module'],
          partialMatch: false,
        },
        { type: 'module-root', pattern: `${MODULES}/*`, capture: ['module'], partialMatch: false },
        { type: 'shared-core', pattern: `${API}/shared/core`, partialMatch: false },
        { type: 'shared-db', pattern: `${API}/shared/db`, partialMatch: false },
        { type: 'shared', pattern: `${API}/shared`, partialMatch: false },
        { type: 'app', pattern: API, partialMatch: false },
      ],
    },
    rules: {
      'boundaries/no-unknown-dependencies': 'error',
      'boundaries/no-unknown-files': 'error',
      // domain and application know nothing about the web framework or the database driver;
      // @dropvault/contracts stays allowed as the source of enums and event types.
      'boundaries/external': [
        'error',
        {
          default: 'allow',
          policies: [
            {
              from: [elementOf('domain'), elementOf('application')],
              disallow: [
                'fastify',
                '@fastify/*',
                '@prisma/client',
                '@prisma/*',
                'pg',
                'node:crypto',
              ],
              message: 'domain and application must not depend on this package (CLAUDE.md §3)',
            },
          ],
        },
      ],
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            {
              from: elementOf('domain'),
              allow: [dependencyTo(ownModule('domain')), dependencyTo(elementOf('shared-core'))],
            },
            {
              from: elementOf('application'),
              allow: [
                dependencyTo(ownModule('domain')),
                dependencyTo(ownModule('application')),
                dependencyTo(elementOf('shared-core')),
                dependencyTo(elementOf('shared')),
              ],
            },
            {
              from: elementOf('infrastructure'),
              allow: [
                dependencyTo(ownModule('domain')),
                dependencyTo(ownModule('application')),
                dependencyTo(ownModule('infrastructure')),
                dependencyTo(elementOf('shared-core')),
                dependencyTo(elementOf('shared-db')),
                dependencyTo(elementOf('shared')),
              ],
            },
            {
              from: elementOf('presentation'),
              allow: [
                dependencyTo(ownModule('domain')),
                dependencyTo(ownModule('application')),
                dependencyTo(ownModule('presentation')),
                dependencyTo(elementOf('shared-core')),
                dependencyTo(elementOf('shared')),
              ],
            },
            {
              from: elementOf('module-root'),
              allow: [
                dependencyTo(ownModule('domain')),
                dependencyTo(ownModule('application')),
                dependencyTo(ownModule('infrastructure')),
                dependencyTo(ownModule('presentation')),
                dependencyTo(elementOf('module-root')),
                dependencyTo(elementOf('shared-core')),
                dependencyTo(elementOf('shared-db')),
                dependencyTo(elementOf('shared')),
              ],
            },
            {
              from: elementOf('app'),
              allow: [
                dependencyTo(elementOf('module-root')),
                dependencyTo(elementOf('shared-core')),
                dependencyTo(elementOf('shared-db')),
                dependencyTo(elementOf('shared')),
              ],
            },
            { from: elementOf('shared-core'), allow: [dependencyTo(elementOf('shared-core'))] },
            {
              from: [elementOf('shared'), elementOf('shared-db')],
              allow: [
                dependencyTo(elementOf('shared-core')),
                dependencyTo(elementOf('shared-db')),
                dependencyTo(elementOf('shared')),
              ],
            },
          ],
        },
      ],
    },
  },

  {
    files: [`${MODULES}/*/domain/**/*.ts`, `${MODULES}/*/application/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'node:crypto', message: 'Use the IdGenerator port / shared adapters instead.' },
          ],
        },
      ],
    },
  },

  // ---------- web: react ----------
  { files: webFiles, ...react.configs.flat.recommended },
  { files: webFiles, ...react.configs.flat['jsx-runtime'] },
  { files: webFiles, ...reactHooks.configs.flat.recommended },
  { files: webFiles, ...reactRefresh.configs.vite },
  { files: webFiles, ...jsxA11y.flatConfigs.recommended },
  {
    files: webFiles,
    languageOptions: { globals: globals.browser },
    plugins: { 'react-refresh': reactRefresh.plugin },
    // Pinned on purpose: `version: 'detect'` calls context.getFilename(), removed in ESLint 10.
    settings: { react: { version: '19.3.1' } },
    rules: {
      'react/prop-types': 'off',
      // CLAUDE.md §7 working agreement
      'react-hooks/exhaustive-deps': 'error',
      'react/jsx-no-leaked-render': 'error',
      'react/function-component-definition': [
        'error',
        { namedComponents: 'function-declaration', unnamedComponents: 'arrow-function' },
      ],
      'react-refresh/only-export-components': ['error', { allowConstantExport: true }],
    },
  },

  // ---------- per-file exceptions, each listed in CLAUDE.md §4 ----------
  {
    files: ['**/*.spec.ts', '**/*.spec.tsx', 'apps/api/test/**/*.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['**/*.config.{js,mjs,ts}', 'apps/web/vite.config.ts'],
    rules: { 'import-x/no-default-export': 'off' },
  },
  {
    files: ['scripts/**/*.mjs', '.husky/**/*.mjs'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off', 'unicorn/no-process-exit': 'off' },
  },
  {
    // The clock implementations are the only wall-clock readers; the lint config holds the selectors.
    files: [
      `${API}/shared/clock/system.clock.ts`,
      `${WEB}/shared/time/server-clock.ts`,
      'eslint.config.js',
    ],
    rules: { 'no-restricted-properties': 'off', 'no-restricted-syntax': 'off' },
  },
  { files: ['**/*.{js,mjs,cjs}'], ...tseslintConfigs.disableTypeChecked },
  prettier,
];

export default defineConfig([{ ignores }, ...configs]);
