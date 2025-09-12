/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable React strict mode for better development experience
  reactStrictMode: true,
  
  // Disable x-powered-by header for security
  poweredByHeader: false,
  
  // Image domains for external images
  images: {
    domains: [
      'localhost',
      'agrinova.com',
      'agronomi.kskgroup.web.id',
      'api.kskgroup.web.id',
      'firebasestorage.googleapis.com',
    ],
    formats: ['image/webp', 'image/avif'],
  },
  
  // Headers for security and performance
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
  
  // Redirects
  async redirects() {
    return [];
  },
  
  // Turbopack configuration (Next.js 15.5+)
  turbopack: {
    rules: {
      // SVG loader for Turbopack
      '*.svg': ['@svgr/webpack'],
    },
    resolveAlias: {
      // Resolve alias untuk Turbopack
      '@': './',
    },
  },
  
  // Experimental features
  experimental: {
    // Optimize for Turbopack
    optimizeCss: true,
  },
  
  // Server external packages (removed @prisma/client as it's not used in frontend)
  serverExternalPackages: [],
  
  // Webpack fallback (for production builds if needed)
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    // Bundle analyzer
    if (process.env.ANALYZE) {
      const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
      config.plugins.push(
        new BundleAnalyzerPlugin({
          analyzerMode: 'static',
          openAnalyzer: false,
        })
      );
    }
    
    // Handle SVG imports
    config.module.rules.push({
      test: /\.svg$/,
      use: ['@svgr/webpack'],
    });
    
    return config;
  },
  
  // Typescript configuration
  typescript: {
    // Ignore type errors during build (for development)
    ignoreBuildErrors: false,
  },
  
  // ESLint configuration
  eslint: {
    // Ignore ESLint errors during build (for development)
    ignoreDuringBuilds: false,
  },
  
  // Output configuration - removed for traditional deployment
  // output: 'standalone', // Only needed for containerized/serverless deployment
  
  // Workspace root for file tracing
  outputFileTracingRoot: require('path').join(__dirname, '../../'),
  
  // Compression
  compress: true,
  
  // Generate ETags for caching
  generateEtags: true,
  
  // Development indicators
  devIndicators: {
    position: 'bottom-right',
  },
  
  // Production source maps
  productionBrowserSourceMaps: false,
  
  
  
  // Modularize imports for better tree shaking
  modularizeImports: {
    'lucide-react': {
      transform: 'lucide-react/dist/esm/icons/{{ kebabCase member }}',
      preventFullImport: true,
    },
    '@heroicons/react/24/outline': {
      transform: '@heroicons/react/24/outline/{{ member }}',
      preventFullImport: true,
    },
    '@heroicons/react/24/solid': {
      transform: '@heroicons/react/24/solid/{{ member }}',
      preventFullImport: true,
    },
  },
};

module.exports = nextConfig;