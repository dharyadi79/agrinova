import { gql } from '@apollo/client';

// Get all estates with pagination
export const GET_ESTATES = gql`
  query GetEstates($companyId: ID, $search: String, $isActive: Boolean, $page: Int, $limit: Int) {
    estates(companyId: $companyId, search: $search, isActive: $isActive, page: $page, limit: $limit) {
      data {
        id
        code
        name
        description
        location
        area
        companyId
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

// Get estates by company
export const GET_ESTATES_BY_COMPANY = gql`
  query GetEstatesByCompany($companyId: ID!) {
    estatesByCompany(companyId: $companyId) {
      id
      code
      name
      description
      location
      area
      companyId
      isActive
      createdAt
      updatedAt
    }
  }
`;

// Get estate by ID
export const GET_ESTATE = gql`
  query GetEstate($id: ID!) {
    estate(id: $id) {
      id
      code
      name
      description
      location
      area
      companyId
      isActive
      createdAt
      updatedAt
    }
  }
`;

// Create new estate
export const CREATE_ESTATE = gql`
  mutation CreateEstate($input: CreateEstateInput!) {
    createEstate(input: $input) {
      id
      code
      name
      description
      location
      area
      companyId
      isActive
      createdAt
      updatedAt
    }
  }
`;

// Update estate
export const UPDATE_ESTATE = gql`
  mutation UpdateEstate($id: ID!, $input: UpdateEstateInput!) {
    updateEstate(id: $id, input: $input) {
      id
      code
      name
      description
      location
      area
      companyId
      isActive
      createdAt
      updatedAt
    }
  }
`;

// Delete estate
export const DELETE_ESTATE = gql`
  mutation DeleteEstate($id: ID!) {
    deleteEstate(id: $id)
  }
`;

// Get estate statistics
export const GET_ESTATE_STATS = gql`
  query GetEstateStats($id: ID!) {
    estateStats(id: $id) {
      divisionCount
      blockCount
      userCount
    }
  }
`;