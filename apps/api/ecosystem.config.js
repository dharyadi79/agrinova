// PM2 Production Configuration for Agrinova API
// Used for production deployment with PM2 process manager

module.exports = {
  apps: [
    {
      // Application Configuration
      name: 'agrinova-api',
      script: './dist/main.js',
      cwd: '/path/to/your/app/apps/api',
      
      // Environment
      env: {
        NODE_ENV: 'development',
        PORT: 3001,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001,
        NODE_OPTIONS: '--max-old-space-size=2048',
      },
      
      // Process Management - Simplified (single instance without Redis)
      instances: 1, // Single instance for simplicity
      exec_mode: 'fork', // Fork mode (simpler than cluster)
      
      // Restart Configuration
      autorestart: true,
      watch: false, // Disable watch in production
      max_memory_restart: '1G', // Restart if memory usage exceeds 1GB
      
      // Logging
      log_file: './logs/combined.log',
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      
      // Advanced Configuration
      min_uptime: '10s', // Minimum uptime before considering app as stable
      max_restarts: 10, // Maximum number of restarts in case of failure
      restart_delay: 4000, // Delay between restarts
      
      // Health Check
      health_check_grace_period: 3000,
      health_check_fatal_exceptions: false,
      
      // Source Control (for deployment)
      ref: 'origin/main',
      repo: 'your-git-repository-url',
      path: '/path/to/your/deployment/folder',
      
      // Pre/Post Deploy Hooks
      'pre-deploy-local': 'echo "Starting deployment..."',
      'post-deploy': 'npm install && npm run build:prod && npm run prisma:generate:prod && npm run prisma:migrate:prod && pm2 restart agrinova-api',
      'pre-setup': 'npm install && npm run build:prod'
    }
  ],
  
  // Deploy Configuration (Optional)
  deploy: {
    production: {
      user: 'your-server-user',
      host: 'your-server-host',
      ref: 'origin/main',
      repo: 'your-git-repository-url',
      path: '/path/to/your/deployment/folder',
      'post-deploy': 'npm install && npm run build:prod && npm run prisma:generate:prod && npm run prisma:migrate:prod && pm2 reload ecosystem.config.js --env production && pm2 save'
    }
  }
};