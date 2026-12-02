module.exports = {
  root: true,
  extends: [require.resolve('@rec/config/eslint-preset.cjs')],
  env: { browser: false, node: true },
};
