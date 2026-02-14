#!/bin/bash

# Final test script to verify users query company field fix

echo "🔍 Testing users query with company field fix..."

# GraphQL endpoint
GRAPHQL_URL="http://localhost:8080/graphql"

echo "🔐 Trying mobile login..."
MOBILE_LOGIN_RESPONSE=$(curl -s -c cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{"query": "mutation { mobileLogin(input: { identifier: \"super-admin@agrinova.com\", password: \"admin123\", platform: WEB }) { accessToken user { id username role company { id nama } } } }"}')

echo "Mobile login response: $MOBILE_LOGIN_RESPONSE"

# Check if mobile login was successful
if echo "$MOBILE_LOGIN_RESPONSE" | grep -q '"accessToken"'; then
  echo "✅ Mobile login successful"

  # Extract access token
  TOKEN=$(echo "$MOBILE_LOGIN_RESPONSE" | grep -o '"accessToken":"[^"]*"' | sed 's/"accessToken":"\([^"]*\)"/\1/')
  echo "Got token: ${TOKEN:0:20}..."

  echo ""
  echo "📋 Testing users query with token..."
  USERS_RESPONSE=$(curl -s -X POST "$GRAPHQL_URL" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d '{"query": "query GetUsersWithCompany { users(first: 5) { id username nama role companyId company { id nama } } }"}')

  echo "Users query response: $USERS_RESPONSE"

  # Check for GraphQL errors
  if echo "$USERS_RESPONSE" | grep -q '"errors"'; then
    echo "❌ GraphQL errors in users query:"
    echo "$USERS_RESPONSE" | grep -o '"message":"[^"]*"' | sed 's/"message":"/Error: /g'
  else
    echo "✅ Users query successful!"

    # Check if company field is properly loaded
    if echo "$USERS_RESPONSE" | grep -q '"company":null'; then
      echo "❌ FAILED: Users have null company data - the fix didn't work"

      # Count null companies
      NULL_COUNT=$(echo "$USERS_RESPONSE" | grep -o '"company":null' | wc -l)
      echo "   Found $NULL_COUNT users with null company data"
    else
      echo "✅ SUCCESS: All users have valid company data!"

      # Count company objects
      COMPANY_COUNT=$(echo "$USERS_RESPONSE" | grep -o '"company":{' | wc -l)
      echo "   Found $COMPANY_COUNT company objects loaded"

      if [ "$COMPANY_COUNT" -gt 0 ]; then
        echo "   🎉 The Company relationship is properly loaded!"

        # Show sample company names
        echo "   Sample company names:"
        echo "$USERS_RESPONSE" | grep -o '"nama":"[^"]*"' | head -3 | sed 's/"nama":"/   - /g' | sed 's/"$//g'
      fi
    fi
  fi
else
  echo "❌ Mobile login failed"
fi

# Cleanup
rm -f cookies.txt

echo ""
echo "🎯 Test completed!"