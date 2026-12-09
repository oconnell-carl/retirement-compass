import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'
import { cstackGuardrailsPlugin } from './eslint-rules/cstack-guardrails.mjs'

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'holdout/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}', 'e2e/**/*.{ts,tsx}', 'scripts/**/*.{ts,tsx}'],
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      cstack: cstackGuardrailsPlugin,
    },
    rules: {
      'cstack/no-comments': 'error',
      'cstack/no-cross-layer-imports': [
        'error',
        {
          layers: [
            { name: 'engine', match: '/src/engine/', forbiddenTargets: ['app'] },
            { name: 'jurisdictions', match: '/src/jurisdictions/', forbiddenTargets: ['app'] },
            { name: 'app', match: '/src/app/', forbiddenTargets: [] },
          ],
          aliases: {
            '@/': '/src/',
          },
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-expect-error': true,
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-check': true,
        },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['src/app/**/*.{ts,tsx}'],
    ignores: ['src/app/hooks/**/*.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    rules: {
      'cstack/no-product-use-effect': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/app/hooks/**/*.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
    rules: {
      'cstack/no-raw-timers': 'error',
    },
  },
)
