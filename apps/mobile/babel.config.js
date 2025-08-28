/**
 * Agrinova Mobile Babel Configuration
 * Simplified configuration for basic functionality
 */

module.exports = function (api) {
  api.cache(true);
  
  return {
    presets: [
      '@react-native/babel-preset'
    ],
    plugins: [
      // Module resolver for clean imports (optional, but commonly used)
      ['module-resolver', {
        root: ['./src'],
        alias: {
          '@': './src',
          '@components': './src/components',
          '@screens': './src/screens',
          '@services': './src/services',
          '@utils': './src/utils',
          '@types': './src/types',
          '@store': './src/store',
          '@hooks': './src/hooks',
          '@assets': './assets',
          '@config': './config',
          '@storage': './src/services/storage',
          '@sync': './src/services/sync',
        },
        extensions: ['.js', '.jsx', '.ts', '.tsx', '.json']
      }],
    ].filter(Boolean),
  };
};
