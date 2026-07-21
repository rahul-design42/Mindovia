const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add missing extensions to support socket.io-client & engine.io-client ESM modules
config.resolver.sourceExts.push('mjs', 'cjs');

module.exports = config;
