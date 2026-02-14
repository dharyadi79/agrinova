#!/bin/bash

GRAPHQL_URL="http://localhost:8080/graphql"

echo "🔄 Testing MANDOR-ASISTEN notification workflow..."
echo ""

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

# Step 3: Create harvest record
echo "3️⃣ Creating harvest record to trigger ASISTEN notification..."
TODAY=$(date +%Y-%m-%d)
CREATE_RESPONSE=$(curl -s -b mandor_cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"mutation { createHarvestRecord(input: { blockId: \\\"$BLOCK_ID\\\", tanggal: \\\"$TODAY\\\", mandorId: \\\"f0000000-0000-0000-0000-000000000001\\\", karyawan: \\\"Karyawan A, Karyawan B\\\", beratTbs: 150.5, jumlahJanjang: 25 }) { id status beratTbs block { nama } mandor { nama } } }\"
  }")

echo "Harvest creation response: $CREATE_RESPONSE"

# Extract harvest record ID
HARVEST_ID=$(echo "$CREATE_RESPONSE" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -z "$HARVEST_ID" ]; then
    echo "❌ Harvest record creation failed"
    exit 1
fi

echo "✅ Harvest record created with ID: $HARVEST_ID"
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

# Step 5: Approve harvest record
echo "5️⃣ Approving harvest record to trigger MANDOR notification..."
APPROVE_RESPONSE=$(curl -s -b asisten_cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"mutation { approveHarvestRecord(input: { id: \\\"$HARVEST_ID\\\", approvedBy: \\\"e0000000-0000-0000-0000-000000000001\\\" }) { id status approvedBy block { nama } mandor { nama } } }\"
  }")

echo "Harvest approval response: $APPROVE_RESPONSE"

echo ""
echo "🎉 Notification workflow test completed!"
echo "📋 Summary:"
echo "   • MANDOR created harvest record"
echo "   • ASISTEN approved the record"
echo "   • Notifications should be triggered at each step"
echo "   • Check frontend dashboards for real-time toast notifications"
echo "   • Check GraphQL server logs for notification creation events"