#!/bin/bash

GRAPHQL_URL="http://localhost:8080/graphql"

echo "🔄 Testing MANAGER and AREA_MANAGER notification workflow..."
echo "📊 High-value harvest threshold test: >5,000,000 IDR (2000kg+ at 2500 IDR/kg)"
echo ""

# Function to cleanup cookies
cleanup_cookies() {
    rm -f mandor_cookies.txt asisten_cookies.txt manager_cookies.txt area_manager_cookies.txt
}

# Cleanup on exit
trap cleanup_cookies EXIT

# Step 1: Login as MANDOR
echo "1️⃣ Logging in as MANDOR..."
MANDOR_RESPONSE=$(curl -s -c mandor_cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "mutation { webLogin(input: { identifier: \"mandor\", password: \"demo123\" }) { success user { id username role nama } } }"
  }')

echo "MANDOR login response: $MANDOR_RESPONSE"

# Check if login was successful
MANDOR_SUCCESS=$(echo "$MANDOR_RESPONSE" | grep -o '"success":true')

if [ -z "$MANDOR_SUCCESS" ]; then
    echo "❌ MANDOR login failed"
    exit 1
fi

echo "✅ MANDOR logged in successfully"
echo ""

# Step 2: Get blocks
echo "2️⃣ Getting available blocks..."
BLOCKS_RESPONSE=$(curl -s -b mandor_cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query { blocks { id nama kodeBlok division { id nama } } }"
  }')

echo "Blocks response: $BLOCKS_RESPONSE"

# Extract first block ID (basic parsing)
BLOCK_ID=$(echo "$BLOCKS_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$BLOCK_ID" ]; then
    echo "❌ No blocks available"
    exit 1
fi

echo "✅ Using block ID: $BLOCK_ID"
echo ""

# Step 3: Create HIGH-VALUE harvest record (>2000kg to trigger management notifications)
echo "3️⃣ Creating HIGH-VALUE harvest record (2500kg) to trigger management notifications..."
TODAY=$(date +%Y-%m-%d)
CREATE_RESPONSE=$(curl -s -b mandor_cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"mutation { createHarvestRecord(input: { blockId: \\\"$BLOCK_ID\\\", tanggal: \\\"$TODAY\\\", mandorId: \\\"f0000000-0000-0000-0000-000000000001\\\", karyawan: \\\"Karyawan A, Karyawan B, Karyawan C\\\", beratTbs: 2500.0, jumlahJanjang: 400 }) { id status beratTbs block { nama } mandor { nama } } }\"
  }")

echo "High-value harvest creation response: $CREATE_RESPONSE"

# Extract harvest record ID
HARVEST_ID=$(echo "$CREATE_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$HARVEST_ID" ]; then
    echo "❌ High-value harvest record creation failed"
    exit 1
fi

echo "✅ High-value harvest record created with ID: $HARVEST_ID (2500kg = 6,250,000 IDR)"
echo "📊 This should trigger MANAGER volume monitoring (>1000kg) and AREA_MANAGER oversight (>2000kg)"
echo ""

# Step 4: Login as ASISTEN
echo "4️⃣ Logging in as ASISTEN..."
ASISTEN_RESPONSE=$(curl -s -c asisten_cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "mutation { webLogin(input: { identifier: \"asisten\", password: \"demo123\" }) { success user { id username role nama } } }"
  }')

echo "ASISTEN login response: $ASISTEN_RESPONSE"

# Check if ASISTEN login was successful
ASISTEN_SUCCESS=$(echo "$ASISTEN_RESPONSE" | grep -o '"success":true')

if [ -z "$ASISTEN_SUCCESS" ]; then
    echo "❌ ASISTEN login failed"
    exit 1
fi

echo "✅ ASISTEN logged in successfully"
echo ""

# Step 5: Approve high-value harvest record
echo "5️⃣ Approving high-value harvest record to trigger MANAGER and AREA_MANAGER notifications..."
APPROVE_RESPONSE=$(curl -s -b asisten_cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"mutation { approveHarvestRecord(input: { id: \\\"$HARVEST_ID\\\", approvedBy: \\\"e0000000-0000-0000-0000-000000000001\\\" }) { id status approvedBy beratTbs block { nama } mandor { nama } } }\"
  }")

echo "High-value harvest approval response: $APPROVE_RESPONSE"

# Calculate expected value
echo ""
echo "💰 Value calculation: 2500kg × 2500 IDR/kg = 6,250,000 IDR (exceeds 5,000,000 IDR threshold)"
echo ""

# Step 6: Test with regular harvest (below threshold)
echo "6️⃣ Testing with regular harvest (below management thresholds)..."
REGULAR_CREATE_RESPONSE=$(curl -s -b mandor_cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"mutation { createHarvestRecord(input: { blockId: \\\"$BLOCK_ID\\\", tanggal: \\\"$TODAY\\\", mandorId: \\\"f0000000-0000-0000-0000-000000000001\\\", karyawan: \\\"Karyawan D\\\", beratTbs: 150.5, jumlahJanjang: 25 }) { id status beratTbs block { nama } mandor { nama } } }\"
  }")

echo "Regular harvest creation response: $REGULAR_CREATE_RESPONSE"

# Extract regular harvest ID
REGULAR_HARVEST_ID=$(echo "$REGULAR_CREATE_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -n "$REGULAR_HARVEST_ID" ]; then
    echo "✅ Regular harvest created (150.5kg = 376,250 IDR - below all thresholds)"
    
    # Approve regular harvest
    REGULAR_APPROVE_RESPONSE=$(curl -s -b asisten_cookies.txt -X POST "$GRAPHQL_URL" \
      -H "Content-Type: application/json" \
      -d "{
        \"query\": \"mutation { approveHarvestRecord(input: { id: \\\"$REGULAR_HARVEST_ID\\\", approvedBy: \\\"e0000000-0000-0000-0000-000000000001\\\" }) { id status approvedBy beratTbs block { nama } mandor { nama } } }\"
      }")
    
    echo "Regular harvest approval response: $REGULAR_APPROVE_RESPONSE"
    echo "📊 This should NOT trigger any management notifications (below all thresholds)"
fi

echo ""
echo "🎉 Management notification workflow test completed!"
echo ""
echo "📋 Summary of expected notifications:"
echo "   ┌─────────────────┬─────────────────────────────────────────────────────"
echo "   │ Role            │ Expected Notifications"
echo "   ├─────────────────┼─────────────────────────────────────────────────────"
echo "   │ ASISTEN         │ • High-value harvest approval request (2500kg)"
echo "   │                 │ • Regular harvest approval request (150.5kg)"
echo "   ├─────────────────┼─────────────────────────────────────────────────────"
echo "   │ MANDOR          │ • Approval notification for both harvests"
echo "   ├─────────────────┼─────────────────────────────────────────────────────"
echo "   │ MANAGER         │ • Volume alert for high-value harvest (>1000kg)"
echo "   │                 │ • High-value approval alert (6.25M IDR > 5M threshold)"
echo "   │                 │ • No notifications for regular harvest (below thresholds)"
echo "   ├─────────────────┼─────────────────────────────────────────────────────"
echo "   │ AREA_MANAGER    │ • Company oversight alert (2500kg > 2000kg)"
echo "   │                 │ • High-value oversight (6.25M IDR > 5M threshold)"
echo "   │                 │ • No notifications for regular harvest (below thresholds)"
echo "   └─────────────────┴─────────────────────────────────────────────────────"
echo ""
echo "🔍 Check the following:"
echo "   • Frontend dashboards for real-time toast notifications"
echo "   • GraphQL server logs for notification creation events"
echo "   • WebSocket connection status in browser dev tools"
echo "   • Database notification table for stored notifications"
echo ""
echo "🧪 Test Commands:"
echo "   • Watch server logs: tail -f /path/to/go/server/logs"
echo "   • Check notifications table: SELECT * FROM notifications ORDER BY created_at DESC;"
echo "   • Test WebSocket: Browser console → WebSocket connection status"