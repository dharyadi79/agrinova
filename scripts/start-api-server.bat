@echo off
echo.
echo ===============================================
echo   Agrinova API Server Startup Manager
echo ===============================================
echo.

REM Change to API directory
cd /d "E:\agrinova\apps\api"

REM Check if port 3001 is in use and kill if necessary
echo 🔍 Checking port 3001 availability...
node "E:\agrinova\scripts\port-manager.js" kill 3001

echo.
echo 🚀 Starting NestJS API Server...
echo    Server will be available at: http://localhost:3001
echo    API Documentation: http://localhost:3001/docs
echo    Press Ctrl+C to stop the server
echo.

REM Start the API server
npm run start:dev

pause