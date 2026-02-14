#!/bin/bash
echo "🔐 Testing GraphQL TPH data with curl..."

# First, login to get authentication cookies
echo "Logging in as mandor..."
LOGIN_RESPONSE=$(curl -s -c cookies.txt -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "query": "mutation { webLogin(input: { identifier: \"mandor\", password: \"demo123\" }) { success user { id username nama role } } }"
  }' \
  http://localhost:8080/graphql)

echo "Login response: $LOGIN_RESPONSE"

# Check if login was successful
if [[ $LOGIN_RESPONSE == *"\"success\":true"* ]]; then
    echo "✅ Login successful!"
    
    # Now test the GET_MY_ASSIGNMENTS query
    echo -e "\n📊 Testing GET_MY_ASSIGNMENTS query..."
    ASSIGNMENTS_RESPONSE=$(curl -s -b cookies.txt -X POST \
      -H "Content-Type: application/json" \
      -d '{
        "query": "query GetMyAssignments { myAssignments { divisions { id nama kode estate { id nama } blocks { id kodeBlok nama tphLocations { id nama kode lokasi status } } } } }"
      }' \
      http://localhost:8080/graphql)
    
    echo "Assignments response:"
    echo "$ASSIGNMENTS_RESPONSE" | python3 -m json.tool 2>/dev/null || echo "$ASSIGNMENTS_RESPONSE"
    
    # Test direct blocks query
    echo -e "\n🔍 Testing direct blocks query..."
    BLOCKS_RESPONSE=$(curl -s -b cookies.txt -X POST \
      -H "Content-Type: application/json" \
      -d '{
        "query": "query GetBlocksForHarvest { blocks { id kodeBlok nama tphLocations { id nama kode lokasi status } } }"
      }' \
      http://localhost:8080/graphql)
    
    echo "Blocks response:"
    echo "$BLOCKS_RESPONSE" | python3 -m json.tool 2>/dev/null || echo "$BLOCKS_RESPONSE"
    
else
    echo "❌ Login failed!"
    echo "Response: $LOGIN_RESPONSE"
fi

# Cleanup
rm -f cookies.txt