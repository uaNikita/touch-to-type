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

// what `version: 'detect'` would have worked out on its own, except that eslint-plugin-react
// implements detect through context.getFilename(), which eslint 10 removed — so asking the
// plugin to detect throws before it can lint a single file
const reactVersion = createRequire(import.meta.url)('react/package.json').version;

export default [
  {
    ignores: [
      '.yarn/**',
      'build/**',
      // react-router's generated route types
      '.react-router/**',
      // the design package the interface is built to: a bundled mock, its stylesheet and a
      // generated runtime. it is reference material rather than source — gitignored, never
      // shipped — and its bundle alone is 850 stylistic errors deep
      'design/**',
    ],
  },

  {
    files: [
      '**/*.js', '**/*.jsx', '**/*.cjs', '**/*.mjs',
      '**/*.ts', '**/*.mts', '**/*.cts', '**/*.tsx',
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      // the only commonjs left is server/config/*.cjs, which the config package loads
      // by name; module covers everything else and module.exports parses either way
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

      // reads the path aliases out of tsconfig.json, which is what lets no-unresolved
      // stay on: an import of a file that moved is then a lint error rather than a
      // build one, and the aliases are checked as well as the relative paths
      'import-x/resolver-next': [
        createTypeScriptImportResolver({ project: './tsconfig.json' }),
      ],
    },
  },

  js.configs.recommended,

  // scoped to the typescript files on purpose: its recommended set replaces several
  // core rules with type-aware versions that only make sense where types exist
  ...tseslint.config({
    files: ['**/*.ts', '**/*.mts', '**/*.cts', '**/*.tsx'],
    extends: [...tseslint.configs.recommended],
  }),

  importPlugin.flatConfigs.recommended,
  react.configs.flat.recommended,
  react.configs.flat['jsx-runtime'],
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,

  // eslint dropped every layout rule from core, so formatting lives here now.
  // braceStyle stroustrup and arrowParens as-needed are the house style — prettier
  // and biome can express neither, which is why formatting stays inside eslint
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
      // react-router's vite plugin resolves this one — it is where the route modules and their
      // manifest arrive from, and there is no file on disk for the resolver to find
      'import-x/no-unresolved': ['error', { ignore: ['^virtual:react-router/'] }],

      '@stylistic/arrow-parens': ['error', 'as-needed', { requireForBlockBody: false }],
      '@stylistic/indent': ['error', 2, {
        SwitchCase: 1,
        flatTernaryExpressions: false,
        offsetTernaryExpressions: false,
      }],
      '@stylistic/jsx-one-expression-per-line': 'off',
      // stylistic 6 replaced the two bracket-spacing rules with list-style, which allows a
      // wrapped list only one item per line. the house style packs several items per line up
      // to max-len, so list-style is off and the two rules it replaced keep checking spacing.
      // both are deprecated since 6.0.0 — when 7 removes them, the choice is list-style's
      // layout or no bracket-spacing check at all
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

      // these three are not defaults anywhere, but the code already carries
      // eslint-disable comments for them — dropping the rules would silently
      // turn those comments into litter
      'no-console': 'warn',
      'no-underscore-dangle': ['error', { allow: ['_id', '__v'] }],

      // switched back off, because importPlugin.flatConfigs a few lines up turns it on. the
      // Immutable.fromJS that originally tripped it went out with immutable
      'import-x/no-named-as-default-member': 'off',

      // the project has no propTypes
      'react/prop-types': 'off',
    },
  },
];
