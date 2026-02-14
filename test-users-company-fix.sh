#!/bin/bash

# Test script to verify that users query now returns company data properly

echo "🔍 Testing users query with company field..."

# GraphQL endpoint
GRAPHQL_URL="http://localhost:8080/query"

# Login query
LOGIN_QUERY='
{
  "query": "mutation { webLogin(input: { identifier: \"super-admin@agrinova.com\", password: \"admin123\" }) { success user { id username role } } }"
}'

echo "🔐 Logging in..."
LOGIN_RESPONSE=$(curl -s -c cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d "$LOGIN_QUERY")

# Check if login was successful
echo "$LOGIN_RESPONSE" | jq -e '.data.webLogin.success' > /dev/null
if [ $? -ne 0 ]; then
  echo "❌ Login failed:"
  echo "$LOGIN_RESPONSE" | jq -r '.errors[].message // "Unknown error"'
  exit 1
fi

echo "✅ Login successful"

# Users query with company field
USERS_QUERY='
{
  "query": "query GetUsersWithCompany { users { id username nama role companyId company { id nama } } }"
}'

echo "📋 Testing users query..."
USERS_RESPONSE=$(curl -s -b cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d "$USERS_QUERY")

# Check for GraphQL errors
echo "$USERS_RESPONSE" | jq -e '.errors' > /dev/null
if [ $? -eq 0 ]; then
  echo "❌ GraphQL errors in users query:"
  echo "$USERS_RESPONSE" | jq -r '.errors[].message'
  exit 1
fi

echo "✅ Users query successful!"

# Extract users count
USERS_COUNT=$(echo "$USERS_RESPONSE" | jq -r '.data.users | length')
echo "📊 Found $USERS_COUNT users"

if [ "$USERS_COUNT" -gt 0 ]; then
  echo ""
  echo "🔍 Sample users with company data:"
  echo "$USERS_RESPONSE" | jq -r '.data.users[:3] | to_entries[] |
    "  \(.key + 1). \(.value.username) (\(.value.role))" +
    "     Company ID: \(.value.companyId)" +
    (if .value.company then
      "     Company Name: \(.value.company.nama)"
    else
      "     Company Name: ❌ NULL - This indicates the fix didn'\''t work"
    end)'

  # Check if all users have company data
  NULL_COUNT=$(echo "$USERS_RESPONSE" | jq -r '.data.users | map(select(.company == null)) | length')
  if [ "$NULL_COUNT" -gt 0 ]; then
    echo ""
    echo "⚠️  Warning: $NULL_COUNT users still have null company data"
  else
    echo ""
    echo "✅ All users have valid company data!"
  fi
fi

# Cleanup
rm -f cookies.txt

echo ""
echo "🎉 Test completed!"