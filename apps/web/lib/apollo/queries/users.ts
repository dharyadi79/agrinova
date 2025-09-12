import { gql } from '@apollo/client';

// Get all users query (for super admin)
export const GET_USERS = gql`
  query GetUsers($filters: UserFilters) {
    users(filters: $filters) {
      data {
        id
        username
        nama
        email
        role
        companyId
        company {
          id
          nama
          status
        }
        employeeId
        phone
        position
        isActive
        createdAt
        lastLogin
        assignedEstates
        assignedEstateNames
        assignedDivisions
        assignedDivisionNames
        assignedCompanies
        assignedCompanyNames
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

// Get user by ID query
export const GET_USER = gql`
  query GetUser($id: ID!) {
    user(id: $id) {
      id
      username
      nama
      email
      role
      companyId
      company {
        id
        nama
        status
      }
      employeeId
      phone
      position
      isActive
      createdAt
      lastLogin
      assignedEstates
      assignedEstateNames
      assignedDivisions
      assignedDivisionNames
      assignedCompanies
      assignedCompanyNames
    }
  }
`;

// Create user mutation
export const CREATE_USER = gql`
  mutation CreateUser($input: CreateUserInput!) {
    createUser(input: $input) {
      id
      username
      nama
      email
      role
      companyId
      employeeId
      phone
      position
      isActive
      createdAt
    }
  }
`;

// Update user mutation
export const UPDATE_USER = gql`
  mutation UpdateUser($id: ID!, $input: UpdateUserInput!) {
    updateUser(id: $id, input: $input) {
      id
      username
      nama
      email
      role
      companyId
      employeeId
      phone
      position
      isActive
      createdAt
      lastLogin
    }
  }
`;

// Delete user mutation
export const DELETE_USER = gql`
  mutation DeleteUser($id: ID!) {
    deleteUser(id: $id)
  }
`;

// Get manageable roles query
export const GET_MANAGEABLE_ROLES = gql`
  query GetManageableRoles {
    manageableRoles
  }
`;

// Get accessible companies query
export const GET_ACCESSIBLE_COMPANIES = gql`
  query GetAccessibleCompanies {
    accessibleCompanies {
      id
      nama
      status
    }
  }
`;

// Get manageable roles query
export const MANAGEABLE_ROLES_QUERY = gql`
  query ManageableRoles {
    manageableRoles
  }
`;

// Get company estates query
export const GET_COMPANY_ESTATES = gql`
  query GetCompanyEstates($companyId: ID!) {
    companyEstates(companyId: $companyId) {
      id
      nama
      kode
    }
  }
`;

// Get estate divisions query
export const GET_ESTATE_DIVISIONS = gql`
  query GetEstateDivisions($estateId: ID!) {
    estateDivisions(estateId: $estateId) {
      id
      nama
      kode
    }
  }
`;

// Type definitions for TypeScript
export interface UserFilters {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  estate?: string;
  division?: string;
  status?: string;
  assignmentType?: string;
}

export interface User {
  id: string;
  username: string;
  nama: string;
  email?: string;
  role: string;
  companyId?: string;
  company?: Company;
  employeeId?: string;
  phone?: string;
  position?: string;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
  assignedEstates?: string[];
  assignedEstateNames?: string[];
  assignedDivisions?: string[];
  assignedDivisionNames?: string[];
  assignedCompanies?: string[];
  assignedCompanyNames?: string[];
}

export interface Company {
  id: string;
  nama: string;
  status: string;
}

export interface Estate {
  id: string;
  nama: string;
  kode: string;
}

export interface Division {
  id: string;
  nama: string;
  kode: string;
}

export interface UsersResponse {
  data: User[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

export interface CreateUserInput {
  username: string;
  email: string;
  nama: string;
  password: string;
  role: string;
  companyId: string;
  phone?: string;
  employeeId?: string;
  assignedEstateIds?: string[];
  assignedDivisionIds?: string[];
  assignedCompanyIds?: string[];
  mustChangePassword?: boolean;
  emailVerified?: boolean;
  isActive?: boolean;
}

export interface UpdateUserInput extends Partial<Omit<CreateUserInput, 'password' | 'companyId'>> {}