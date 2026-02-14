#!/bin/bash

# Setup ADB reverse port forwarding for USB-connected Android device
# This script sets up localhost:8080 forwarding for mobile development

echo "🔧 Setting up ADB reverse port forwarding for USB Android device"
echo "================================================================"

# Check if ADB is available
if ! command -v adb &> /dev/null; then
    echo "❌ ADB not found. Please install Android SDK Platform Tools"
    echo "💡 Download from: https://developer.android.com/tools/releases/platform-tools"
    exit 1
fi

echo "✅ ADB found"

# Check if device is connected
echo "🔍 Checking for connected devices..."
DEVICES=$(adb devices | grep -E "(device|emulator)" | grep -v "List of devices")

if [ -z "$DEVICES" ]; then
    echo "❌ No Android devices found"
    echo "💡 Please ensure:"
    echo "   1. USB debugging is enabled on your device"
    echo "   2. Device is connected via USB cable"
    echo "   3. You've authorized the debugging connection"
    echo ""
    echo "🔧 To enable USB debugging:"
    echo "   Settings → About Phone → Tap 'Build Number' 7 times"
    echo "   Settings → Developer Options → USB Debugging ✅"
    exit 1
fi

echo "✅ Connected devices:"
adb devices

# Set up port forwarding
echo ""
echo "🔄 Setting up port forwarding..."
echo "   Host localhost:8080 → Device localhost:8080"

# Remove any existing reverse forwards for port 8080
adb reverse --remove tcp:8080 2>/dev/null || true

# Set up new reverse forward
if adb reverse tcp:8080 tcp:8080; then
    echo "✅ Port forwarding successful!"
    echo ""
    echo "📱 Your Android device can now access:"
    echo "   http://localhost:8080 → Your development server"
    echo "   http://localhost:8080/graphql → GraphQL endpoint"
    echo "   http://localhost:8080/health → Health check"
    echo ""
    echo "🔍 Testing connection..."
    
    # Test the connection from device
    if adb shell curl -s --connect-timeout 5 http://localhost:8080/health > /dev/null 2>&1; then
        echo "✅ Connection test successful!"
        echo "🎉 Your Flutter app should now connect without timeouts"
    else
        echo "⚠️  Connection test failed - server may not be running"
        echo "💡 Start your GraphQL server: cd apps/golang && make dev"
    fi
    
    echo ""
    echo "📋 Current reverse forwards:"
    adb reverse --list
    
    echo ""
    echo "🚀 Next steps:"
    echo "   1. Restart your Flutter app: flutter run"
    echo "   2. Try logging in with: satpam / demo123"
    echo "   3. Enjoy fast, reliable localhost connection!"
    
else
    echo "❌ Port forwarding failed"
    echo "💡 Try:"
    echo "   adb kill-server"
    echo "   adb start-server"
    echo "   Then run this script again"
    exit 1
fi

echo ""
echo "ℹ️  To remove port forwarding later:"
echo "   adb reverse --remove tcp:8080"
echo ""
echo "ℹ️  To see all forwards:"
echo "   adb reverse --list"