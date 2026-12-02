module.exports = {
  root: true,
  extends: [require.resolve('@rec/config/eslint-preset.cjs')],
  env: { jest: true },
  rules: {
    // NestJS uses constructor parameter properties + decorators that need runtime imports.
    '@typescript-eslint/consistent-type-imports': 'off',
  },
};
