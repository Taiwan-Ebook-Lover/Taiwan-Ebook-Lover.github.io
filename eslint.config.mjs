import comments from '@eslint-community/eslint-plugin-eslint-comments';
import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { guardrailConfigs } from './lint/guardrails.mjs';

export default defineConfig([
  globalIgnores(['build', 'playwright-report', 'test-results']),
  {
    files: ['**/*.{ts,mts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-console': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'error',
      // The router reads a redirect that a loader throws.
      '@typescript-eslint/only-throw-error': [
        'error',
        { allow: [{ from: 'package', package: '@tanstack/router-core', name: 'Redirect' }] },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.config.js', 'quality/*.cjs'],
    extends: [js.configs.recommended],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    files: ['{quality,lint}/*.mjs'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    plugins: { '@eslint-community/eslint-comments': comments },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
      '@eslint-community/eslint-comments/require-description': 'error',
      // A comment like `/* eslint no-console: off */` would be a way around the rules above.
      '@eslint-community/eslint-comments/no-use': [
        'error',
        {
          allow: [
            'eslint-disable',
            'eslint-disable-line',
            'eslint-disable-next-line',
            'eslint-enable',
          ],
        },
      ],
      // The exceptions of these rules are paths in the config, where a review sees them.
      '@eslint-community/eslint-comments/no-restricted-disable': [
        'error',
        'guardrails/*',
        '@eslint-community/eslint-comments/*',
      ],
    },
  },
  ...guardrailConfigs,
  {
    // Its own `onCaughtError` replaces the one of React, which prints the error.
    files: ['src/main.tsx'],
    rules: { 'no-console': ['warn', { allow: ['error'] }] },
  },
  {
    // Playwright reads which fixtures a fixture needs from the pattern, and `{}` means none.
    files: ['e2e/support/test.ts'],
    rules: { 'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }] },
  },
]);
