/**
 * Shared ESLint preset (ESLint 8 "eslintrc" format).
 * Usage in a package: `.eslintrc.cjs` -> `module.exports = { root: true, extends: [require.resolve('@rec/config/eslint-preset.cjs')] };`
 * Plugins are installed at the repo root (see root package.json devDependencies).
 */
module.exports = {
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
  plugins: ['@typescript-eslint', 'import'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:import/typescript',
    'prettier',
  ],
  env: { node: true, es2022: true },
  ignorePatterns: ['dist', '.next', '.expo', 'node_modules', 'coverage', '*.cjs', '*.js'],
  rules: {
    // Any use of `any` in new code must be justified with an eslint-disable comment.
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports', disallowTypeAnnotations: false }],
    'import/order': [
      'error',
      {
        groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
        'newlines-between': 'ignore',
      },
    ],
    'import/no-duplicates': 'error',
  },
};
