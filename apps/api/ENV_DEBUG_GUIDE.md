# Environment Configuration Debug Guide

This guide explains how to debug which environment files are being used by your NestJS application and troubleshoot configuration issues.

## 🔧 Available Tools

### 1. Application Startup Logging

When you start your NestJS application, you'll now see detailed environment information in the console:

```bash
npm run start:dev
# or
npm run start:prod
```

**Example Output:**
```
🔧 Environment File Detection Results:
📂 Working Directory: E:\agrinova\apps\api
🌍 NODE_ENV: development

📝 File Check Results:
   ❌ NOT FOUND .env.development.local -> E:\agrinova\apps\api\.env.development.local
   ❌ NOT FOUND .env.local -> E:\agrinova\apps\api\.env.local
   ❌ NOT FOUND .env.development -> E:\agrinova\apps\api\.env.development
   ✅ EXISTS .env -> E:\agrinova\apps\api\.env

🎯 Environment files that will be loaded (in order):
   1. .env

🔧 Configuration Factory Called
📊 Config Object Keys: 15
🌍 Environment: development
🚀 Port: 3001
🔗 API Prefix: api/v1
🌐 App URL: http://localhost:3001
📋 Environment Variables Loaded: DATABASE_URL, JWT_SECRET, CORS_ORIGIN

============================================================
🌍 ENVIRONMENT CONFIGURATION DETAILS
============================================================
📂 Working Directory: E:\agrinova\apps\api
🌍 NODE_ENV: development
🚀 Process ID: 12345
⏰ Started at: 2024-01-20T10:30:00.000Z
```

### 2. CLI Debug Tool

Use the standalone CLI tool to analyze environment files without starting the application:

```bash
# From the API directory
npx ts-node src/cli/env-debug.cli.ts
```

**Example Output:**
```
🔍 Environment File Debug Tool
==================================================
📂 Working Directory: E:\agrinova\apps\api
🌍 NODE_ENV: development
🚀 Process ID: 12345
⚗️  Node Version: v18.17.0

📝 Environment Files Check:
   ✅ .env
      📍 Path: E:\agrinova\apps\api\.env
      📏 Size: 2.45 KB
      🕒 Modified: 2024-01-20T10:15:00.000Z
      🔧 Variables: 12
      📋 Variable Names:
         NODE_ENV=development
         PORT=3001
         DATABASE_URL=post****************************5432
         JWT_SECRET=****************************
```

### 3. Debug API Endpoints (Production)

Access debug information via API endpoints (requires Super Admin role):

```bash
# Get environment info
GET /api/v1/debug/env-info
Authorization: Bearer <super-admin-jwt-token>

# Get configuration values (masked)
GET /api/v1/debug/config-values
Authorization: Bearer <super-admin-jwt-token>

# Get environment files status
GET /api/v1/debug/env-files
Authorization: Bearer <super-admin-jwt-token>
```

## 🌍 Environment File Loading Order

NestJS ConfigModule loads environment files in this priority order:

1. `.env.${NODE_ENV}.local` (e.g., `.env.development.local`)
2. `.env.local`
3. `.env.${NODE_ENV}` (e.g., `.env.development`)
4. `.env`

**Important Notes:**
- Files loaded later override values from earlier files
- System environment variables override all file values
- Use `.local` files for machine-specific overrides (add to `.gitignore`)

## 🚀 Environment Setup Examples

### Development Environment
```bash
# .env.development
NODE_ENV=development
PORT=3001
LOG_LEVEL=debug
SWAGGER_ENABLED=true
DATABASE_URL=postgresql://user:pass@localhost:5432/agrinova_dev
JWT_SECRET=your-development-secret-here
```

### Production Environment
```bash
# .env.production
NODE_ENV=production
PORT=3001
LOG_LEVEL=info
SWAGGER_ENABLED=false
DATABASE_URL=postgresql://user:pass@prod-server:5432/agrinova
JWT_SECRET=your-super-secure-production-secret
CORS_ORIGIN=https://your-domain.com
```

### Local Override (machine-specific)
```bash
# .env.local (add to .gitignore)
DATABASE_URL=postgresql://localhost:5432/agrinova_local
DEBUG_CONFIG=true
LOG_LEVEL=debug
```

## 🔍 Debugging Environment Issues

### Issue: Wrong environment file loaded
**Solution:** Check file naming and NODE_ENV value
```bash
# Check current NODE_ENV
echo $NODE_ENV

# Use the CLI tool to see which files exist
npx ts-node src/cli/env-debug.cli.ts
```

### Issue: Configuration values not loaded
**Solution:** Verify file format and variable names
```bash
# Check if variables are properly formatted (KEY=VALUE)
# No spaces around the = sign
# No quotes unless needed for the value
```

### Issue: Database connection fails
**Solution:** Enable debug logging
```bash
# Add to your environment file
DEBUG_CONFIG=true
LOG_LEVEL=debug

# Check the masked DATABASE_URL in logs
```

### Issue: CORS errors in production
**Solution:** Verify CORS_ORIGIN configuration
```bash
# Check via debug API
curl -H "Authorization: Bearer <token>" \
  http://localhost:3001/api/v1/debug/config-values
```

## 🛡️ Security Best Practices

### 1. Environment File Security
- Never commit `.env.local` or `.env.*.local` files
- Use strong secrets in production
- Rotate secrets regularly
- Use different secrets for different environments

### 2. Debug Endpoint Security
- Debug endpoints are restricted to Super Admin only
- Sensitive values are automatically masked in responses
- Enable debug endpoints only when needed

### 3. Logging Security
- Sensitive values are masked in all logs
- Production logs exclude debug information by default
- Environment variable names are logged, not values

## 📝 Environment Variables Reference

### Required Variables
```bash
DATABASE_URL=postgresql://user:pass@host:port/database
JWT_SECRET=minimum-32-character-secret-key
```

### Optional Variables
```bash
# Server Configuration
PORT=3001
API_PREFIX=api/v1
APP_URL=http://localhost:3001

# Database
DATABASE_SSL=true
DATABASE_SSL_REJECT_UNAUTHORIZED=false

# CORS
CORS_ORIGIN=http://localhost:3000
CORS_CREDENTIALS=true

# Firebase (for notifications)
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----..."
FIREBASE_CLIENT_EMAIL=service@your-project.iam.gserviceaccount.com

# Logging
LOG_LEVEL=info
LOG_FILE_ENABLED=true
LOG_FILE_PATH=./logs

# Development
SWAGGER_ENABLED=true
DEV_TOOLS_ENABLED=true
DEBUG_CONFIG=false
```

## 🚨 Troubleshooting Common Issues

### Application won't start
1. Check required environment variables are set
2. Verify DATABASE_URL format
3. Ensure JWT_SECRET is at least 32 characters
4. Check file permissions on .env files

### Configuration not updating
1. Restart the application (config is loaded at startup)
2. Check file naming (.env vs .env.development)
3. Verify NODE_ENV matches your file suffix
4. Check for syntax errors in .env file

### Debug endpoints not accessible
1. Ensure you're authenticated as Super Admin
2. Check JWT token validity
3. Verify endpoint URLs and HTTP methods
4. Check network connectivity and CORS settings

## 📚 Additional Resources

- [NestJS Configuration Documentation](https://docs.nestjs.com/techniques/configuration)
- [dotenv Documentation](https://github.com/motdotla/dotenv)
- [Environment Variable Best Practices](https://12factor.net/config)