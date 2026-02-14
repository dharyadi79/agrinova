#!/bin/bash

# Simple test script to verify that users query now returns company data properly

echo "🔍 Testing users query with company field..."

# GraphQL endpoint
GRAPHQL_URL="http://localhost:8080/graphql"

echo "🔐 Logging in..."
LOGIN_RESPONSE=$(curl -s -c cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{"query": "mutation { webLogin(input: { identifier: \"super-admin@agrinova.com\", password: \"admin123\" }) { success user { id username role } } }"}')

# Check if login was successful (simple string check)
if echo "$LOGIN_RESPONSE" | grep -q '"success":true'; then
  echo "✅ Login successful"
else
  echo "❌ Login failed:"
  echo "$LOGIN_RESPONSE"
  exit 1
fi

echo "📋 Testing users query..."
USERS_RESPONSE=$(curl -s -b cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{"query": "query GetUsersWithCompany { users { id username nama role companyId company { id nama } } }"}')

# Check for GraphQL errors
if echo "$USERS_RESPONSE" | grep -q '"errors"'; then
  echo "❌ GraphQL errors in users query:"
  echo "$USERS_RESPONSE" | grep -o '"message":"[^"]*"' | sed 's/"message":"/Error: /g'
  exit 1
fi

echo "✅ Users query successful!"

# Count users (simple approach)
USERS_COUNT=$(echo "$USERS_RESPONSE" | grep -o '"username"' | wc -l)
echo "📊 Found $USERS_COUNT users"

if [ "$USERS_COUNT" -gt 0 ]; then
  echo ""
  echo "🔍 Sample user data:"

  # Extract first few usernames and company data
  echo "$USERS_RESPONSE" | grep -o '"username":"[^"]*"' | head -3 | while read -r line; do
    username=$(echo "$line" | sed 's/"username":"\([^"]*\)"/\1/')
    echo "  - User: $username"

    # Check if company exists for this user
    if echo "$USERS_RESPONSE" | grep -A5 -B5 "$username" | grep -q '"company":{'; then
      echo "    ✅ Company data found"
      # Extract company name if possible
      company_name=$(echo "$USERS_RESPONSE" | grep -A10 -B5 "$username" | grep '"nama":' | head -1 | sed 's/.*"nama":"\([^"]*\)".*/\1/')
      if [ "$company_name" != "" ]; then
        echo "    Company: $company_name"
      fi
    else
      echo "    ❌ Company data missing"
    fi
  done
fi

# Overall check for company data
if echo "$USERS_RESPONSE" | grep -q '"company":null'; then
  echo ""
  echo "⚠️  Warning: Some users have null company data"
else
  echo ""
  echo "✅ All users appear to have valid company data!"
fi

# Cleanup
rm -f cookies.txt

echo ""
echo "🎉 Test completed!"