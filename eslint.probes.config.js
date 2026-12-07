import { defineConfig } from 'eslint/config';
import { configs as tseslintConfigs } from 'typescript-eslint';

import { configs, ignores } from './eslint.config.js';

// Same rules as the main config, but `*.probe.ts` files are linted and, since they are excluded
// from every tsconfig on purpose, type-aware rules are disabled for them. Boundaries need no types.
export default defineConfig([
  { ignores: ignores.filter((pattern) => pattern !== '**/*.probe.ts') },
  ...configs,
  { files: ['**/*.probe.ts'], ...tseslintConfigs.disableTypeChecked },
]);
