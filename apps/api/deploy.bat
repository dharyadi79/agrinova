@echo off
REM Simple deployment script for Agrinova API (Windows - without Redis/Docker)

echo 🚀 Starting Agrinova API deployment...

REM Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed
    exit /b 1
)

REM Check if npm is installed
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo ❌ npm is not installed
    exit /b 1
)

REM Check if .env.production exists
if not exist .env.production (
    echo ❌ .env.production file not found
    exit /b 1
)

echo ✅ Environment check passed

REM Install dependencies
echo 📦 Installing dependencies...
call npm ci --only=production
if %errorlevel% neq 0 (
    echo ❌ Failed to install dependencies
    exit /b 1
)

REM Build application
echo 🔨 Building application...
call npm run build:prod
if %errorlevel% neq 0 (
    echo ❌ Build failed
    exit /b 1
)

REM Generate Prisma client
echo 🗄️ Generating Prisma client...
call npm run prisma:generate:prod
if %errorlevel% neq 0 (
    echo ❌ Prisma client generation failed
    exit /b 1
)

REM Run database migrations
echo 🔄 Running database migrations...
call npm run prisma:migrate:prod
if %errorlevel% neq 0 (
    echo ❌ Database migration failed
    exit /b 1
)

REM Check if PM2 is installed
where pm2 >nul 2>nul
if %errorlevel% equ 0 (
    echo 🔧 Using PM2 for process management...
    
    REM Stop existing process
    call pm2 stop agrinova-api >nul 2>nul
    
    REM Start with PM2
    call pm2 start ecosystem.config.js --env production
    
    REM Save PM2 configuration
    call pm2 save
    
    echo ✅ API deployed and running with PM2!
    echo 📊 Check status: pm2 status
    echo 📝 Check logs: pm2 logs agrinova-api
    
) else (
    echo ⚠️  PM2 not found, starting with npm...
    echo 🔧 Starting API server...
    
    REM Create logs directory if it doesn't exist
    if not exist logs mkdir logs
    
    REM Start with npm (background process)
    start /B npm run start:prod > logs\app.log 2>&1
    
    echo ✅ API deployed and running!
    echo 📊 Check logs: type logs\app.log
    echo 🛑 Stop server: taskkill /F /IM node.exe
)

REM Health check
echo 🏥 Performing health check...
timeout /t 5 /nobreak >nul

curl -f http://localhost:3001/api/v1/health >nul 2>nul
if %errorlevel% equ 0 (
    echo ✅ Health check passed - API is running!
) else (
    echo ❌ Health check failed - Please check logs
    exit /b 1
)

echo 🎉 Deployment completed successfully!
pause