# Agrinova API Server Startup Manager - PowerShell Version

Write-Host ""
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host "   Agrinova API Server Startup Manager" -ForegroundColor Cyan  
Write-Host "===============================================" -ForegroundColor Cyan
Write-Host ""

# Change to API directory
$apiDir = "E:\agrinova\apps\api"
$scriptDir = "E:\agrinova\scripts"

if (-not (Test-Path $apiDir)) {
    Write-Host "❌ API directory not found: $apiDir" -ForegroundColor Red
    exit 1
}

Set-Location $apiDir

# Check if port 3001 is in use and kill if necessary
Write-Host "🔍 Checking port 3001 availability..." -ForegroundColor Yellow

try {
    $portCheck = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue
    if ($portCheck) {
        Write-Host "⚠️  Port 3001 is in use. Attempting to free it..." -ForegroundColor Yellow
        
        # Get the process ID using port 3001
        $processId = $portCheck.OwningProcess
        $process = Get-Process -Id $processId -ErrorAction SilentlyContinue
        
        if ($process) {
            Write-Host "🔍 Found process: $($process.ProcessName) (PID: $processId)" -ForegroundColor Yellow
            Write-Host "🛑 Stopping process..." -ForegroundColor Yellow
            Stop-Process -Id $processId -Force
            Write-Host "✅ Process stopped successfully" -ForegroundColor Green
            Start-Sleep -Seconds 2
        }
    } else {
        Write-Host "✅ Port 3001 is available" -ForegroundColor Green
    }
} catch {
    Write-Host "✅ Port 3001 is available (no conflicts detected)" -ForegroundColor Green
}

Write-Host ""
Write-Host "🚀 Starting NestJS API Server..." -ForegroundColor Green
Write-Host "   📍 Server URL: http://localhost:3001" -ForegroundColor Cyan
Write-Host "   📚 API Docs: http://localhost:3001/docs" -ForegroundColor Cyan
Write-Host "   ⏹️  Press Ctrl+C to stop the server" -ForegroundColor Yellow
Write-Host ""

# Check if package.json exists
if (-not (Test-Path "package.json")) {
    Write-Host "❌ package.json not found in $apiDir" -ForegroundColor Red
    exit 1
}

# Start the API server
try {
    & npm run start:dev
} catch {
    Write-Host ""
    Write-Host "❌ Failed to start API server: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "   Make sure you have run 'npm install' in the API directory" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "Press any key to continue..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")