#!/bin/bash

echo "🔄 Resetting Frontend Cache and Session..."

# Stop Next.js if running
echo "📱 Stopping Next.js server..."
pkill -f "next.*3000" 2>/dev/null || echo "No Next.js process found"

# Clear Next.js cache
echo "🗑️  Clearing Next.js cache..."
cd /mnt/e/agrinova/apps/web
rm -rf .next/cache
rm -rf .next/build
rm -rf .next/static

# Restart Next.js server
echo "🚀 Starting Next.js server fresh..."
npm run dev > /dev/null 2>&1 &
NEXT_PID=$!

echo "⏳ Waiting for Next.js to start..."
sleep 5

# Check if Next.js is running
if curl -s -I http://localhost:3000 | head -1 | grep -q "200"; then
    echo "✅ Next.js server started successfully (PID: $NEXT_PID)"
    echo ""
    echo "🌐 Frontend available at: http://localhost:3000/dashboard/harvest"
    echo ""
    echo "📋 Next Steps:"
    echo "1. Open http://localhost:3000/dashboard/harvest"
    echo "2. Login with:"
    echo "   - Username: mandor"
    echo "   - Password: demo123"
    echo "3. The dashboard should now show:"
    echo "   ✅ Harvest statistics (no 'access denied' errors)"
    echo "   ✅ Block selection (Divisi A with A1 & A2 blocks)"
    echo "   ✅ Harvest data (20 records displayed)"
    echo ""
    echo "🔍 If issues persist, check browser console for errors."
else
    echo "❌ Failed to start Next.js server"
    exit 1
fi