#!/bin/bash

# Agrinova Android-WSL2 Connectivity Setup Script
# This script sets up connectivity between Android devices and WSL2 GraphQL server

echo "🚀 Agrinova Android-WSL2 Connectivity Setup"
echo "============================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
GRAPHQL_PORT=8080
WSL_DIST="Ubuntu"

# Function to print colored output
print_status() {
    echo -e "${GREEN}✅${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠️${NC} $1"
}

print_error() {
    echo -e "${RED}❌${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ️${NC} $1"
}

# Check if running in WSL
check_wsl_environment() {
    if [[ ! -f /proc/version ]] || ! grep -q "microsoft" /proc/version; then
        print_error "This script must be run inside WSL2"
        exit 1
    fi
    print_status "Running in WSL2 environment"
}

# Get WSL2 IP address
get_wsl_ip() {
    WSL_IP=$(hostname -I | awk '{print $1}')
    if [[ -z "$WSL_IP" ]]; then
        print_error "Could not determine WSL2 IP address"
        exit 1
    fi
    print_status "WSL2 IP address: $WSL_IP"
}

# Get Windows host IP address
get_windows_ip() {
    WINDOWS_IP=$(ip route | grep default | awk '{print $3}')
    if [[ -z "$WINDOWS_IP" ]]; then
        print_error "Could not determine Windows host IP address"
        exit 1
    fi
    print_status "Windows host IP address: $WINDOWS_IP"
}

# Check if GraphQL server is running
check_graphql_server() {
    print_info "Checking GraphQL server on localhost:$GRAPHQL_PORT..."
    if curl -s -m 5 "http://localhost:$GRAPHQL_PORT/health" > /dev/null; then
        print_status "GraphQL server is running on localhost:$GRAPHQL_PORT"
        return 0
    else
        print_error "GraphQL server is not running on localhost:$GRAPHQL_PORT"
        print_info "Please start the GraphQL server with: make dev"
        return 1
    fi
}

# Setup ADB reverse port forwarding
setup_adb_forwarding() {
    print_info "Setting up ADB reverse port forwarding..."
    
    # Check if ADB is available
    if ! command -v adb &> /dev/null; then
        print_error "ADB is not installed or not in PATH"
        print_info "Please install Android SDK Platform Tools"
        return 1
    fi
    
    # Check if device is connected
    DEVICE_COUNT=$(adb devices | grep -v "List of devices" | grep "device" | wc -l)
    if [[ $DEVICE_COUNT -eq 0 ]]; then
        print_error "No Android devices connected via ADB"
        print_info "Please connect your Android device and enable USB debugging"
        return 1
    fi
    
    print_status "Found $DEVICE_COUNT Android device(s) connected"
    
    # Set up reverse port forwarding
    adb reverse tcp:$GRAPHQL_PORT tcp:$GRAPHQL_PORT
    if [[ $? -eq 0 ]]; then
        print_status "ADB reverse port forwarding configured: device:$GRAPHQL_PORT -> host:$GRAPHQL_PORT"
        return 0
    else
        print_error "Failed to configure ADB reverse port forwarding"
        return 1
    fi
}

# Test connectivity from Android device perspective
test_android_connectivity() {
    print_info "Testing connectivity from Android device perspective..."
    
    # Test if we can reach the forwarded port
    adb shell "curl -s -m 5 http://localhost:$GRAPHQL_PORT/health" > /dev/null
    if [[ $? -eq 0 ]]; then
        print_status "Android device can reach GraphQL server via localhost:$GRAPHQL_PORT"
        return 0
    else
        print_warning "Direct localhost test failed, trying alternative methods..."
        
        # Test via Windows host IP
        adb shell "curl -s -m 5 http://$WINDOWS_IP:$GRAPHQL_PORT/health" > /dev/null
        if [[ $? -eq 0 ]]; then
            print_status "Android device can reach GraphQL server via Windows IP: $WINDOWS_IP:$GRAPHQL_PORT"
            return 0
        else
            print_error "Android device cannot reach GraphQL server"
            return 1
        fi
    fi
}

# Create Windows batch script for easy setup
create_windows_script() {
    cat > /mnt/c/Users/Public/agrinova-android-setup.bat << 'EOF'
@echo off
echo Agrinova Android-WSL2 Connectivity Setup (Windows)
echo ================================================

REM Check if ADB is available
where adb >nul 2>nul
if %errorlevel% neq 0 (
    echo Error: ADB is not installed or not in PATH
    echo Please install Android SDK Platform Tools
    pause
    exit /b 1
)

REM Check if device is connected
for /f %%i in ('adb devices ^| find /c "device"') do set DEVICE_COUNT=%%i
set /a DEVICE_COUNT=%DEVICE_COUNT%-1

if %DEVICE_COUNT% leq 0 (
    echo Error: No Android devices connected
    echo Please connect your Android device and enable USB debugging
    pause
    exit /b 1
)

echo Found %DEVICE_COUNT% Android device(s) connected

REM Set up reverse port forwarding
echo Setting up ADB reverse port forwarding...
adb reverse tcp:8080 tcp:8080

if %errorlevel% equ 0 (
    echo Success: ADB reverse port forwarding configured
    echo Your Android device can now access localhost:8080
) else (
    echo Error: Failed to configure ADB reverse port forwarding
)

pause
EOF

    print_status "Created Windows setup script: C:\\Users\\Public\\agrinova-android-setup.bat"
}

# Main execution
main() {
    echo
    print_info "Starting Agrinova Android-WSL2 connectivity setup..."
    echo
    
    # Step 1: Environment checks
    check_wsl_environment
    get_wsl_ip
    get_windows_ip
    
    echo
    print_info "Network Information:"
    echo "  WSL2 IP: $WSL_IP"
    echo "  Windows Host IP: $WINDOWS_IP"
    echo "  GraphQL Port: $GRAPHQL_PORT"
    echo
    
    # Step 2: Check GraphQL server
    if ! check_graphql_server; then
        print_warning "GraphQL server is not running. Please start it first."
        exit 1
    fi
    
    echo
    
    # Step 3: Setup ADB forwarding
    if setup_adb_forwarding; then
        echo
        # Step 4: Test connectivity
        test_android_connectivity
    else
        print_warning "ADB forwarding setup failed. Please check ADB connection."
    fi
    
    echo
    
    # Step 5: Create Windows helper script
    create_windows_script
    
    echo
    print_status "Setup complete!"
    echo
    print_info "Next steps:"
    echo "  1. Copy .wslconfig to your Windows user directory (%USERPROFILE%)"
    echo "  2. Restart WSL2: wsl --shutdown (from Windows PowerShell)"
    echo "  3. Restart WSL2: wsl"
    echo "  4. Run this script again to verify connectivity"
    echo "  5. Build and install your Flutter app"
    echo
    print_info "Flutter app should now connect to: http://localhost:8080/graphql"
    echo
}

# Run main function
main "$@"