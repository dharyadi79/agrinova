import { gql } from '@apollo/client';

// Web Login mutation - specifically for web browser authentication with cookies
export const WEB_LOGIN_MUTATION = gql`
  mutation WebLogin($input: WebLoginInput!) {
    webLogin(input: $input) {
      success
      user {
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
      }
      companies {
        id
        nama
        status
      }
      sessionId
      message
    }
  }
`;

// Login mutation - using the GraphQL schema from the Go server
export const LOGIN_MUTATION = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      accessToken
      refreshToken
      tokenType
      expiresIn
      expiresAt
      refreshExpiresAt
      user {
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
      }
      assignments {
        companies {
          id
          nama
          status
        }
        estates {
          id
          nama
          lokasi
          luasHa
        }
        divisions {
          id
          nama
          kode
          estate {
            id
            nama
          }
        }
      }
    }
  }
`;

// Refresh token mutation (now returns comprehensive profile data)
export const REFRESH_TOKEN_MUTATION = gql`
  mutation RefreshToken($input: RefreshTokenInput!) {
    refreshToken(input: $input) {
      accessToken
      refreshToken
      tokenType
      expiresIn
      expiresAt
      refreshExpiresAt
      user {
        id
        username
        nama
        email
        role
        companyId
      }
      assignments {
        companies {
          id
          nama
          status
        }
        estates {
          id
          nama
          lokasi
          luasHa
        }
        divisions {
          id
          nama
          kode
        }
      }
    }
  }
`;

// Login mutation with comprehensive profile data (consolidated from enhancedLogin)
export const ENHANCED_LOGIN_MUTATION = gql`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      accessToken
      refreshToken
      tokenType
      expiresIn
      expiresAt
      refreshExpiresAt
      user {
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
      }
      assignments {
        companies {
          id
          nama
          status
        }
        estates {
          id
          nama
          lokasi
          luasHa
        }
        divisions {
          id
          nama
          kode
          estate {
            id
            nama
          }
        }
      }
      profile {
        ... on SuperAdminProfile {
          totalCompanies
          totalUsers
          systemHealth {
            status
            uptime
            version
          }
        }
        ... on CompanyAdminProfile {
          company {
            id
            nama
            status
          }
          totalUsers
          totalEstates
          performanceMetrics {
            monthlyHarvest
            activeUsers
            systemEfficiency
          }
        }
        ... on AreaManagerProfile {
          assignedCompanies {
            id
            nama
            status
          }
          totalEstates
          performanceMetrics {
            crossCompanyHarvest
            managedEstates
            efficiencyScore
          }
        }
        ... on ManagerProfile {
          company {
            id
            nama
          }
          assignedEstates {
            id
            nama
            lokasi
            luasHa
          }
          performanceMetrics {
            totalHarvest
            estateEfficiency
            teamPerformance
          }
        }
        ... on AsistenProfile {
          company {
            id
            nama
          }
          estate {
            id
            nama
            lokasi
          }
          assignedDivisions {
            id
            nama
            kode
          }
          performanceMetrics {
            approvalsThisMonth
            divisionEfficiency
            responseTime
          }
        }
        ... on MandorProfile {
          company {
            id
            nama
          }
          estate {
            id
            nama
          }
          assignedDivisions {
            id
            nama
            kode
          }
          performanceMetrics {
            harvestInput
            teamSize
            productivity
          }
        }
        ... on SatpamProfile {
          company {
            id
            nama
          }
          performanceMetrics {
            gateChecksToday
            averageProcessingTime
            securityAlerts
          }
        }
      }
    }
  }
`;

// Refresh token mutation with comprehensive profile data (consolidated from enhancedRefreshToken)
export const ENHANCED_REFRESH_TOKEN_MUTATION = gql`
  mutation RefreshToken($refreshToken: String!) {
    refreshToken(refreshToken: $refreshToken) {
      accessToken
      refreshToken
      tokenType
      expiresIn
      expiresAt
      refreshExpiresAt
      user {
        id
        username
        nama
        email
        role
      }
      profile {
        ... on SuperAdminProfile {
          totalCompanies
          totalUsers
          systemHealth {
            status
            uptime
            version
          }
        }
        ... on CompanyAdminProfile {
          company {
            id
            nama
            status
          }
          totalUsers
          totalEstates
        }
        ... on ManagerProfile {
          assignedEstates {
            id
            nama
          }
          performanceMetrics {
            totalHarvest
            estateEfficiency
          }
        }
      }
    }
  }
`;

// Logout mutation
export const LOGOUT_MUTATION = gql`
  mutation Logout {
    logout
  }
`;

// Get current user query
export const ME_QUERY = gql`
  query Me {
    me {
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
    }
  }
`;

// Update user profile mutation
export const UPDATE_PROFILE_MUTATION = gql`
  mutation UpdateProfile($input: UpdateUserInput!) {
    updateUser(input: $input) {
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
      createdAt
      updatedAt
    }
  }
`;

// Change password mutation
export const CHANGE_PASSWORD_MUTATION = gql`
  mutation ChangePassword($input: ChangePasswordInput!) {
    changePassword(input: $input)
  }
`;

// Get user devices query
export const USER_DEVICES_QUERY = gql`
  query UserDevices {
    me {
      id
      # Note: Device information not available in current schema
      # This would need to be added to the backend schema
    }
  }
`;

// Logout from all devices mutation
export const LOGOUT_ALL_DEVICES_MUTATION = gql`
  mutation LogoutAllDevices {
    logoutAllDevices
  }
`;

// Manageable roles query
export const MANAGEABLE_ROLES_QUERY = gql`
  query ManageableRoles {
    manageableRoles
  }
`;

// Type definitions for TypeScript
export interface LoginInput {
  identifier: string;
  password: string;
  platform: 'WEB' | 'ANDROID' | 'IOS';
  deviceId?: string;
  deviceFingerprint?: string;
  rememberDevice?: boolean;
}

export interface AuthPayload {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  expiresAt: string;
  refreshExpiresAt: string;
  user: User;
  assignments: UserAssignments;
  profile?: UserProfile;
}

export interface User {
  id: string;
  username: string;
  nama: string;
  email?: string;
  role: string;
  companyId: string;
  company: Company;
}

export interface Company {
  id: string;
  nama: string;
  status: string;
}

export interface Estate {
  id: string;
  nama: string;
  lokasi?: string;
  luasHa?: number;
}

export interface Division {
  id: string;
  nama: string;
  kode: string;
  estate?: Estate;
}

export interface UserAssignments {
  companies: Company[];
  estates: Estate[];
  divisions: Division[];
}

export interface UserProfile {
  __typename: string;
  [key: string]: any;
}

// WebLogin specific types
export interface WebLoginInput {
  identifier: string;
  password: string;
}

export interface WebLoginPayload {
  success: boolean;
  user: User;
  companies: Company[];
  sessionId: string;
  message: string;
}

// Update user profile input
export interface UpdateUserProfileInput {
  id: string;
  nama?: string;
  email?: string;
}

// Change password input
export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  logoutOtherDevices?: boolean;
}