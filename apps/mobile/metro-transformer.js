/**
 * Custom Metro Transformer for Agrinova Mobile
 * Handles SQLite files and offline-first asset optimization
 */

const upstreamTransformer = require('@expo/metro-config/babel-transformer');
const fs = require('fs');
const path = require('path');

// SQLite file transformer
function transformSQLiteFile({ filename, src }) {
  // Convert SQLite file to base64 for embedding
  const base64Data = src.toString('base64');
  
  return {
    code: `module.exports = {
      data: "${base64Data}",
      type: "sqlite",
      size: ${src.length},
      filename: "${path.basename(filename)}"
    };`,
    map: null,
  };
}

// CSV file transformer (for seed data)
function transformCSVFile({ filename, src }) {
  const csvContent = src.toString('utf8');
  const lines = csvContent.split('\n').filter(line => line.trim());
  
  // Parse CSV into JSON
  if (lines.length === 0) {
    return {
      code: 'module.exports = [];',
      map: null,
    };
  }
  
  const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
  const data = lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
    const obj = {};
    headers.forEach((header, index) => {
      obj[header] = values[index] || '';
    });
    return obj;
  });
  
  return {
    code: `module.exports = ${JSON.stringify(data, null, 2)};`,
    map: null,
  };
}

// JSON file transformer with validation
function transformJSONFile({ filename, src }) {
  try {
    const jsonData = JSON.parse(src.toString('utf8'));
    
    // Validate and optimize JSON
    const optimizedJson = JSON.stringify(jsonData);
    
    return {
      code: `module.exports = ${optimizedJson};`,
      map: null,
    };
  } catch (error) {
    throw new Error(`Invalid JSON in ${filename}: ${error.message}`);
  }
}

// Asset optimization
function optimizeAsset({ filename, src }) {
  const ext = path.extname(filename).toLowerCase();
  const basename = path.basename(filename);
  
  // For production, we can add asset optimization here
  const isProduction = process.env.NODE_ENV === 'production';
  
  if (isProduction) {
    // Add hash to filename for cache busting
    const hash = require('crypto').createHash('md5').update(src).digest('hex').substr(0, 8);
    const nameWithHash = basename.replace(ext, `-${hash}${ext}`);
    
    return {
      code: `module.exports = {
        uri: require('./assets/${nameWithHash}'),
        width: null,
        height: null,
        hash: "${hash}",
        size: ${src.length}
      };`,
      map: null,
    };
  }
  
  return null; // Use default transformer
}

module.exports.transform = function ({ src, filename, options }) {
  const ext = path.extname(filename).toLowerCase();
  
  // Handle SQLite database files
  if (['.db', '.sqlite', '.sqlite3'].includes(ext)) {
    return transformSQLiteFile({ filename, src });
  }
  
  // Handle CSV files (for seed data)
  if (ext === '.csv') {
    return transformCSVFile({ filename, src });
  }
  
  // Handle JSON files with validation
  if (ext === '.json' && !filename.includes('package.json')) {
    return transformJSONFile({ filename, src });
  }
  
  // Handle image assets with optimization
  if (['.png', '.jpg', '.jpeg', '.gif', '.webp'].includes(ext)) {
    const optimized = optimizeAsset({ filename, src });
    if (optimized) {
      return optimized;
    }
  }
  
  // Handle TypeScript files with custom configurations
  if (['.ts', '.tsx'].includes(ext)) {
    // Add custom Babel presets for offline-first features
    const customOptions = {
      ...options,
      caller: {
        ...options.caller,
        bundler: 'metro',
        platform: options.platform,
      },
      plugins: [
        ...(options.plugins || []),
        // Add plugins for offline-first optimizations
        ['@babel/plugin-proposal-decorators', { legacy: true }],
        ['@babel/plugin-proposal-class-properties', { loose: true }],
        // Transform dynamic imports for better code splitting
        '@babel/plugin-syntax-dynamic-import',
        // Optimize async/await for SQLite operations
        ['@babel/plugin-transform-runtime', {
          helpers: true,
          regenerator: true,
        }],
      ],
    };
    
    return upstreamTransformer.transform({ src, filename, options: customOptions });
  }
  
  // Use default transformer for other files
  return upstreamTransformer.transform({ src, filename, options });
};

// Additional transformer for environment-specific code
module.exports.getCacheKey = function () {
  return JSON.stringify({
    upstreamCacheKey: upstreamTransformer.getCacheKey(),
    thisTransformerKey: '1.0.0',
    nodeEnv: process.env.NODE_ENV,
    platform: process.env.EXPO_PLATFORM,
  });
};
