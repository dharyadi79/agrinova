#!/bin/bash

# Test script to reproduce harvest approval GraphQL error
set -e

API_URL="http://localhost:8080/graphql"

echo "🚀 Testing harvest approval GraphQL error..."

# Step 1: Login as Mandor
echo "1. Logging in as Mandor..."
MANDOR_RESPONSE=$(curl -s -X POST $API_URL \
  -H "Content-Type: application/json" \
  -d '{
    "query": "mutation WebLogin($input: WebLoginInput!) { webLogin(input: $input) { success user { id username role } message } }",
    "variables": {
      "input": {
        "identifier": "mandor1",
        "password": "password123"
      }
    }
  }')

echo "Mandor login response: $MANDOR_RESPONSE"

# Check if login was successful
if [[ $MANDOR_RESPONSE == *'"success":true'* ]]; then
  echo "✅ Mandor login successful"
  MANDOR_USER_ID=$(echo $MANDOR_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
  echo "Mandor User ID: $MANDOR_USER_ID"
else
  echo "❌ Mandor login failed"
  exit 1
fi

# Step 2: Get blocks
echo "2. Getting available blocks..."
BLOCKS_RESPONSE=$(curl -s -X POST $API_URL \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query GetBlocks { blocks { id kodeBlok nama } }"
  }')

echo "Blocks response: $BLOCKS_RESPONSE"

# Extract first block ID
BLOCK_ID=$(echo $BLOCKS_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "Using Block ID: $BLOCK_ID"

# Step 3: Create harvest record
echo "3. Creating harvest record..."
CREATE_RESPONSE=$(curl -s -X POST $API_URL \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"mutation CreateHarvestRecord(\$input: CreateHarvestRecordInput!) { createHarvestRecord(input: \$input) { id status mandorId blockId beratTbs jumlahJanjang karyawan } }\",
    \"variables\": {
      \"input\": {
        \"tanggal\": \"$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)\",
        \"mandorId\": \"$MANDOR_USER_ID\",
        \"blockId\": \"$BLOCK_ID\",
        \"karyawan\": \"Test Worker\",
        \"beratTbs\": 100.5,
        \"jumlahJanjang\": 25
      }
    }
  }")

echo "Create harvest response: $CREATE_RESPONSE"

# Extract harvest record ID
HARVEST_ID=$(echo $CREATE_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "Created Harvest ID: $HARVEST_ID"

# Step 4: Login as Asisten
echo "4. Logging in as Asisten..."
ASISTEN_RESPONSE=$(curl -s -X POST $API_URL \
  -H "Content-Type: application/json" \
  -d '{
    "query": "mutation WebLogin($input: WebLoginInput!) { webLogin(input: $input) { success user { id username role } message } }",
    "variables": {
      "input": {
        "identifier": "asisten1",
        "password": "password123"
      }
    }
  }')

echo "Asisten login response: $ASISTEN_RESPONSE"

if [[ $ASISTEN_RESPONSE == *'"success":true'* ]]; then
  echo "✅ Asisten login successful"
  ASISTEN_USER_ID=$(echo $ASISTEN_RESPONSE | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
  echo "Asisten User ID: $ASISTEN_USER_ID"
else
  echo "❌ Asisten login failed"
  exit 1
fi

# Step 5: Attempt to approve harvest record (this should trigger the error)
echo "5. Attempting to approve harvest record..."
echo "⚠️  This is where the error should occur..."

APPROVE_RESPONSE=$(curl -s -X POST $API_URL \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"mutation ApproveHarvestRecord(\$input: ApproveHarvestInput!) { approveHarvestRecord(input: \$input) { id status approvedBy approvedAt } }\",
    \"variables\": {
      \"input\": {
        \"id\": \"$HARVEST_ID\",
        \"approvedBy\": \"$ASISTEN_USER_ID\"
      }
    }
  }")

echo "Approve harvest response: $APPROVE_RESPONSE"

# Check for errors
if [[ $APPROVE_RESPONSE == *'"errors"'* ]]; then
  echo "❌ APPROVAL ERROR DETECTED:"
  echo "$APPROVE_RESPONSE" | jq '.errors' 2>/dev/null || echo "Raw error: $APPROVE_RESPONSE"
  
  # Check if it's an empty error object
  if [[ $APPROVE_RESPONSE == *'"errors":[{}]'* ]]; then
    echo "🔍 FOUND THE ISSUE: Empty error object detected!"
  elif [[ $APPROVE_RESPONSE == *'"errors":[]'* ]]; then
    echo "🔍 FOUND THE ISSUE: Empty error array detected!"
  fi
else
  echo "✅ Harvest record approved successfully"
fi

echo "🎉 Test completed!"