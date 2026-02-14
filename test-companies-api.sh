#!/bin/bash

echo "🚀 Starting GraphQL Companies API Test Suite..."
echo

# Test health endpoint
echo "🏥 Testing Health Endpoint..."
curl -s http://localhost:8080/health
echo
echo

# Test companies query
echo "🧪 Testing Companies GraphQL Query..."
curl -s -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query GetCompanies { companies { id nama alamat telepon status users { id username } estates { id nama } createdAt updatedAt } }"
  }' \
  http://localhost:8080/graphql | jq .
echo

# Test create company mutation
echo "🧪 Testing Create Company Mutation..."
COMPANY_NAME="Test Company $(date +%s)"
curl -s -X POST \
  -H "Content-Type: application/json" \
  -d "{
    \"query\": \"mutation CreateCompany(\$input: CreateCompanyInput!) { createCompany(input: \$input) { id nama alamat telepon status createdAt } }\",
    \"variables\": {
      \"input\": {
        \"nama\": \"$COMPANY_NAME\",
        \"alamat\": \"Test Address\",
        \"telepon\": \"+62123456789\"
      }
    }
  }" \
  http://localhost:8080/graphql | jq .
echo

echo "✨ Test Suite Complete!"
echo
echo "📋 Next Steps:"
echo "1. Visit http://localhost:3000/dashboard/companies"
echo "2. Login as Super Admin or Company Admin"
echo "3. Test CRUD operations in the UI"