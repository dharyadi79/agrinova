#!/bin/bash
# Simple deployment script for Agrinova API (without Redis/Docker)

echo "🚀 Starting Agrinova API deployment..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed"
    exit 1
fi

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed"
    exit 1
fi

# Load production environment
if [ -f .env.production ]; then
    echo "✅ Loading production environment..."
    export $(cat .env.production | xargs)
else
    echo "❌ .env.production file not found"
    exit 1
fi

# Install dependencies
echo "📦 Installing dependencies..."
npm ci --only=production

# Build application
echo "🔨 Building application..."
npm run build:prod

# Generate Prisma client
echo "🗄️ Generating Prisma client..."
npm run prisma:generate:prod

# Run database migrations
echo "🔄 Running database migrations..."
npm run prisma:migrate:prod

# Check if PM2 is installed
if command -v pm2 &> /dev/null; then
    echo "🔧 Using PM2 for process management..."
    
    # Stop existing process
    pm2 stop agrinova-api 2>/dev/null || echo "No existing process to stop"
    
    # Start with PM2
    pm2 start ecosystem.config.js --env production
    
    # Save PM2 configuration
    pm2 save
    
    echo "✅ API deployed and running with PM2!"
    echo "📊 Check status: pm2 status"
    echo "📝 Check logs: pm2 logs agrinova-api"
    
else
    echo "⚠️  PM2 not found, starting with npm..."
    echo "🔧 Starting API server..."
    
    # Start with npm (background process)
    nohup npm run start:prod > ./logs/app.log 2>&1 &
    
    # Save PID for later stopping
    echo $! > ./agrinova-api.pid
    
    echo "✅ API deployed and running!"
    echo "📊 Check logs: tail -f ./logs/app.log"
    echo "🛑 Stop server: kill \$(cat ./agrinova-api.pid)"
fi

# Health check
echo "🏥 Performing health check..."
sleep 5

if curl -f http://localhost:3001/api/v1/health &> /dev/null; then
    echo "✅ Health check passed - API is running!"
else
    echo "❌ Health check failed - Please check logs"
    exit 1
fi

echo "🎉 Deployment completed successfully!"