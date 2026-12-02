// Expo SDK 52+ configures Metro for pnpm/yarn monorepos automatically (watchFolders, nodeModulesPaths).
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
