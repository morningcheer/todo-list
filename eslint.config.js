import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';

/**
 * ESLint 10 flat config. `eslint-plugin-react` is deliberately absent: its peer range stops at
 * ESLint 9, and with the automatic JSX runtime its remaining useful rules are covered by
 * typescript-eslint. Adding it back would mean pinning the whole toolchain down.
 */
export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'src-tauri/**', 'test-results/**', 'public/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // TypeScript already knows about undefined names; this rule only produces false
      // positives for DOM and Node globals in a project with no `env` concept.
      'no-undef': 'off',
      '@typescript-eslint/consistent-type-imports': 'error',
      // The browser bundle has no Node runtime, and only the platform seam may reach the bridge.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@tauri-apps/api',
              message: 'Import it in src/platform/ or src/storage/, behind an interface.',
            },
          ],
          patterns: ['node:*'],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportDeclaration[source.value=/^@tauri-apps/]',
          message: 'Tauri imports belong in src/platform/ or src/storage/, behind an interface.',
        },
      ],
    },
  },
  {
    // Domain logic is deterministic and framework-free (AGENTS.md).
    files: ['src/game/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: 'Use an injected Clock (src/game/clock.ts) instead of Date.now().',
        },
        {
          selector: "NewExpression[callee.name='Date']",
          message: 'Use an injected Clock (src/game/clock.ts) instead of new Date().',
        },
        {
          selector: "CallExpression[callee.property.name='setInterval']",
          message: 'Progress advances on recorded events, never on a timer (ADR-0004).',
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { sourceType: 'module' },
    // Node scripts have no browser globals; `no-undef` cannot know that without an env config.
    rules: { 'no-console': 'off', 'no-undef': 'off' },
  },
  {
    files: ['tests/**/*.{ts,tsx}', 'scripts/**/*.mjs', 'vite.config.ts', '*.config.{ts,js}'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // The seams that are allowed to touch the real world.
    files: [
      'src/game/clock.ts',
      'src/storage/tauri-sqlite.ts',
      'src/storage/sqlite-clock.ts',
      'src/platform/tauri/**',
    ],
    rules: { 'no-restricted-syntax': 'off' },
  },
  prettier,
);
