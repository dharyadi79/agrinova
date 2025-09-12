import { gql } from '@apollo/client';

// Get all companies with pagination
export const GET_COMPANIES = gql`
  query GetCompanies($search: String, $isActive: Boolean, $page: Int, $limit: Int) {
    companies(search: $search, isActive: $isActive, page: $page, limit: $limit) {
      data {
        id
        code
        name
        description
        isActive
        createdAt
        updatedAt
      }
      pagination {
        page
        limit
        total
        pages
      }
    }
  }
`;

// Get company by ID
export const GET_COMPANY = gql`
  query GetCompany($id: ID!) {
    company(id: $id) {
      id
      code
      name
      description
      isActive
      createdAt
      updatedAt
    }
  }
`;

// Create new company
export const CREATE_COMPANY = gql`
  mutation CreateCompany($input: CreateCompanyInput!) {
    createCompany(input: $input) {
      id
      code
      name
      description
      isActive
      createdAt
      updatedAt
    }
  }
`;

// Update company
export const UPDATE_COMPANY = gql`
  mutation UpdateCompany($id: ID!, $input: UpdateCompanyInput!) {
    updateCompany(id: $id, input: $input) {
      id
      code
      name
      description
      isActive
      createdAt
      updatedAt
    }
  }
`;

// Delete company
export const DELETE_COMPANY = gql`
  mutation DeleteCompany($id: ID!) {
    deleteCompany(id: $id)
  }
`;

// Get company statistics
export const GET_COMPANY_STATS = gql`
  query GetCompanyStats($id: ID!) {
    companyStats(id: $id) {
      estateCount
      divisionCount
      userCount
      totalArea
    }
  }
`;