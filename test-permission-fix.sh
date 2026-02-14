#!/bin/bash

echo "🔍 Testing Harvest Approval Permission Issue"

# Login first to get a valid token
echo "📝 Logging in as asisten..."
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:8080/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "mutation { login(input: { identifier: \"asisten\", password: \"password123\", platform: WEB }) { accessToken user { id username role permissions } } }"
  }')

echo "📝 Login Response:"
echo "$LOGIN_RESPONSE" | jq '.'

# Extract token and user info
TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.data.login.accessToken')
USER_ID=$(echo "$LOGIN_RESPONSE" | jq -r '.data.login.user.id')
USER_ROLE=$(echo "$LOGIN_RESPONSE" | jq -r '.data.login.user.role')
PERMISSIONS=$(echo "$LOGIN_RESPONSE" | jq -r '.data.login.user.permissions[]')

echo "✅ Login successful"
echo "👤 User ID: $USER_ID"
echo "🎭 Role: $USER_ROLE"
echo "🔑 Permissions:"
echo "$PERMISSIONS"

# Check if user has approve:harvest permission
if echo "$PERMISSIONS" | grep -q "approve:harvest"; then
    echo "✅ User has approve:harvest permission"
else
    echo "❌ User does NOT have approve:harvest permission"
fi

# Get pending harvest records
echo "📊 Getting pending harvest records..."
RECORDS_RESPONSE=$(curl -s -X POST http://localhost:8080/graphql \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "query": "query { harvestRecordsByStatus(status: PENDING) { id tanggal mandor { nama } status } }"
  }')

echo "📊 Pending Records Response:"
echo "$RECORDS_RESPONSE" | jq '.'

# Check if we have pending records
RECORD_COUNT=$(echo "$RECORDS_RESPONSE" | jq '.data.harvestRecordsByStatus | length')

if [ "$RECORD_COUNT" -gt 0 ]; then
    # Get the first record ID
    FIRST_RECORD_ID=$(echo "$RECORDS_RESPONSE" | jq -r '.data.harvestRecordsByStatus[0].id')
    echo "🎯 Testing approval for record: $FIRST_RECORD_ID"

    # Try to approve the first pending record
    echo "🎯 Attempting to approve harvest record..."
    APPROVAL_RESPONSE=$(curl -s -X POST http://localhost:8080/graphql \
      -H "Content-Type: application/json" \
      -H "Authorization: Bearer $TOKEN" \
      -d "{
        \"query\": \"mutation { approveHarvestRecord(input: { id: \\\"$FIRST_RECORD_ID\\\", approvedBy: \\\"$USER_ID\\\" }) { id status approvedBy approvedAt } }\"
      }")

    echo "✅ Approval Response:"
    echo "$APPROVAL_RESPONSE" | jq '.'

    # Check for errors
    if echo "$APPROVAL_RESPONSE" | jq -e '.errors' >/dev/null; then
        echo "❌ Approval failed with errors"
        ERROR_MESSAGE=$(echo "$APPROVAL_RESPONSE" | jq -r '.errors[0].message')
        echo "Error: $ERROR_MESSAGE"
        
        if echo "$ERROR_MESSAGE" | grep -q "permission"; then
            echo "🔍 Permission error detected!"
            echo "🔍 Required permission: approve:harvest"
            echo "🔍 User permissions: $PERMISSIONS"
        fi
    else
        echo "✅ Harvest record approved successfully!"
    fi
else
    echo "📝 No pending records found to test approval"
fi