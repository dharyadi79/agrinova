#!/bin/bash

# Test script to verify that users query now returns company data properly

echo "🔍 Testing users query with company field..."

# GraphQL endpoint (using /query as per server logs)
GRAPHQL_URL="http://localhost:8080/query"

echo "🔐 Logging in..."
LOGIN_RESPONSE=$(curl -s -c cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{"query": "mutation { webLogin(input: { identifier: \"super-admin@agrinova.com\", password: \"admin123\" }) { success user { id username role } } }"}')

echo "Login response: $LOGIN_RESPONSE"

# Check if login was successful (simple string check)
if echo "$LOGIN_RESPONSE" | grep -q '"success":true'; then
  echo "✅ Login successful"
else
  echo "❌ Login failed - trying with mobile login mutation..."

  # Try mobile login instead
  MOBILE_LOGIN_RESPONSE=$(curl -s -c cookies.txt -X POST "$GRAPHQL_URL" \
    -H "Content-Type: application/json" \
    -d '{"query": "mutation { mobileLogin(input: { identifier: \"super-admin@agrinova.com\", password: \"admin123\", platform: WEB }) { accessToken user { id username role company { id nama } } } }"}')

  echo "Mobile login response: $MOBILE_LOGIN_RESPONSE"

  if echo "$MOBILE_LOGIN_RESPONSE" | grep -q '"accessToken"'; then
    echo "✅ Mobile login successful"

    # Extract access token for subsequent requests
    TOKEN=$(echo "$MOBILE_LOGIN_RESPONSE" | grep -o '"accessToken":"[^"]*"' | sed 's/"accessToken":"\([^"]*\)"/\1/')
    echo "Got token: ${TOKEN:0:20}..."

    echo "📋 Testing users query with token..."
    USERS_RESPONSE=$(curl -s -X POST "$GRAPHQL_URL" \
      -H "Content-Type: application/json" \
      -H "Authorization: Bearer $TOKEN" \
      -d '{"query": "query GetUsersWithCompany { users { id username nama role companyId company { id nama } } }"}')

    echo "Users query response: $USERS_RESPONSE"

    # Check for GraphQL errors
    if echo "$USERS_RESPONSE" | grep -q '"errors"'; then
      echo "❌ GraphQL errors in users query:"
      echo "$USERS_RESPONSE" | grep -o '"message":"[^"]*"' | sed 's/"message":"/Error: /g'
    else
      echo "✅ Users query successful!"

      # Count users (simple approach)
      USERS_COUNT=$(echo "$USERS_RESPONSE" | grep -o '"username"' | wc -l)
      echo "📊 Found $USERS_COUNT users"

      if [ "$USERS_COUNT" -gt 0 ]; then
        echo ""
        echo "🔍 Checking for company data..."

        # Check if any users have null company
        if echo "$USERS_RESPONSE" | grep -q '"company":null'; then
          echo "❌ Some users have null company data - fix didn't work"
        else
          echo "✅ All users appear to have valid company data!"
        fi

        # Look for company names
        COMPANY_COUNT=$(echo "$USERS_RESPONSE" | grep -o '"company":{' | wc -l)
        echo "🏢 Found $COMPANY_COUNT company objects in response"

        if [ "$COMPANY_COUNT" -gt 0 ]; then
          echo "✅ Company relationship is properly loaded!"
        fi
      fi
    fi

    rm -f cookies.txt
    exit 0
  else
    echo "❌ Mobile login also failed"
  fi

  rm -f cookies.txt
  exit 1
fi

echo "📋 Testing users query with cookies..."
USERS_RESPONSE=$(curl -s -b cookies.txt -X POST "$GRAPHQL_URL" \
  -H "Content-Type: application/json" \
  -d '{"query": "query GetUsersWithCompany { users { id username nama role companyId company { id nama } } }"}')

echo "Users query response: $USERS_RESPONSE"

# Check for GraphQL errors
if echo "$USERS_RESPONSE" | grep -q '"errors"'; then
  echo "❌ GraphQL errors in users query:"
  echo "$USERS_RESPONSE" | grep -o '"message":"[^"]*"' | sed 's/"message":"/Error: /g'
else
  echo "✅ Users query successful!"

  # Count users (simple approach)
  USERS_COUNT=$(echo "$USERS_RESPONSE" | grep -o '"username"' | wc -l)
  echo "📊 Found $USERS_COUNT users"

  if [ "$USERS_COUNT" -gt 0 ]; then
    echo ""
    echo "🔍 Checking for company data..."

    # Check if any users have null company
    if echo "$USERS_RESPONSE" | grep -q '"company":null'; then
      echo "❌ Some users have null company data - fix didn't work"
    else
      echo "✅ All users appear to have valid company data!"
    fi

    # Look for company names
    COMPANY_COUNT=$(echo "$USERS_RESPONSE" | grep -o '"company":{' | wc -l)
    echo "🏢 Found $COMPANY_COUNT company objects in response"

    if [ "$COMPANY_COUNT" -gt 0 ]; then
      echo "✅ Company relationship is properly loaded!"
    fi
  fi
fi

# Cleanup
rm -f cookies.txt

echo ""
echo "🎉 Test completed!"