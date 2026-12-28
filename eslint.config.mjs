import { createRequire } from 'node:module';

import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import importPlugin from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// `version: 'detect'` throws before it can lint a file: eslint-plugin-react implements it through
// context.getFilename(), which eslint 10 removed
const reactVersion = createRequire(import.meta.url)('react/package.json').version;

export default [
  {
    ignores: [
      '.yarn/**',
      'build/**',
      // react-router's generated route types
      '.react-router/**',
      // reference material the interface is built to: a bundled mock and its stylesheet, gitignored
      // and never shipped
      'design/**',
    ],
  },

  {
    files: [
      '**/*.js', '**/*.jsx', '**/*.mjs',
      '**/*.ts', '**/*.mts', '**/*.cts', '**/*.tsx',
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    settings: {
      react: { version: reactVersion },

      // reads the path aliases out of tsconfig.json, which is what lets no-unresolved stay on:
      // an import of a file that moved is a lint error rather than a build one
      'import-x/resolver-next': [
        createTypeScriptImportResolver({ project: './tsconfig.json' }),
      ],
    },
  },

  js.configs.recommended,

  // scoped to the typescript files: its recommended set replaces several core rules with versions
  // that only make sense where types exist
  ...tseslint.config({
    files: ['**/*.ts', '**/*.mts', '**/*.cts', '**/*.tsx'],
    extends: [...tseslint.configs.recommended],
  }),

  importPlugin.flatConfigs.recommended,
  react.configs.flat.recommended,
  react.configs.flat['jsx-runtime'],
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,

  // eslint has no layout rules in core any more. braceStyle stroustrup and arrowParens as-needed
  // are the house style, and neither prettier nor biome can express them
  stylistic.configs.customize({
    indent: 2,
    quotes: 'single',
    semi: true,
    jsx: true,
    arrowParens: false,
    braceStyle: 'stroustrup',
    commaDangle: 'always-multiline',
    quoteProps: 'as-needed',
  }),

  {
    rules: {
      // react-router's vite plugin resolves this one, and no file on disk answers for it
      'import-x/no-unresolved': ['error', { ignore: ['^virtual:react-router/'] }],

      '@stylistic/arrow-parens': ['error', 'as-needed', { requireForBlockBody: false }],
      '@stylistic/indent': ['error', 2, {
        SwitchCase: 1,
        flatTernaryExpressions: false,
        offsetTernaryExpressions: false,
      }],
      '@stylistic/jsx-one-expression-per-line': 'off',
      // list-style allows a wrapped list only one item per line, where the house style packs
      // several up to max-len. the two bracket-spacing rules it replaced stand in for it. both are
      // deprecated, so stylistic 7 forces the choice
      '@stylistic/list-style': 'off',
      '@stylistic/array-bracket-spacing': ['error', 'never'],
      '@stylistic/object-curly-spacing': ['error', 'always'],
      '@stylistic/max-len': ['error', 100, 2, {
        ignoreUrls: true,
        ignoreStrings: true,
        ignoreTemplateLiterals: true,
        ignoreRegExpLiterals: true,
      }],
      '@stylistic/multiline-ternary': 'off',
      '@stylistic/no-extra-parens': 'off',

      // output goes through server/utils/log.mts. a script that prints says so with an
      // eslint-disable
      'no-console': 'warn',
      'no-underscore-dangle': 'error',

      // importPlugin.flatConfigs above, in this very file, trips it
      'import-x/no-named-as-default-member': 'off',

      // the project has no propTypes
      'react/prop-types': 'off',
    },
  },
];
