# Test Profile Update Mutations

## Prerequisites
1. Make sure Go GraphQL server is running on http://localhost:8080
2. Login first to get authentication cookies/session

## Test Mutations

### 1. Test Login (Web)
```graphql
mutation WebLogin {
  webLogin(input: {
    identifier: "mandor1",
    password: "password123"
  }) {
    success
    message
    user {
      id
      username
      nama
      email
      role
    }
    sessionId
  }
}
```

### 2. Test Me Query (Check Authentication)
```graphql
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
    createdAt
    updatedAt
  }
}
```

### 3. Test Update Profile
```graphql
mutation UpdateProfile {
  updateUser(input: {
    id: "USER_ID_FROM_ME_QUERY",
    nama: "Updated Name",
    email: "updated@email.com"
  }) {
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
    updatedAt
  }
}
```

### 4. Test Change Password
```graphql
mutation ChangePassword {
  changePassword(input: {
    currentPassword: "password123",
    newPassword: "newpassword123",
    confirmPassword: "newpassword123",
    logoutOtherDevices: false
  })
}
```

### 5. Test Logout All Devices
```graphql
mutation LogoutAllDevices {
  logoutAllDevices
}
```

## Expected Results

1. **WebLogin** - Should return `success: true` with user data and sessionId
2. **Me Query** - Should return current user data (confirms authentication works)
3. **UpdateProfile** - Should return updated user with new nama/email
4. **ChangePassword** - Should return `true` for successful password change
5. **LogoutAllDevices** - Should return `true` and invalidate all sessions

## Test Notes

- Replace `USER_ID_FROM_ME_QUERY` with actual user ID from Me query
- Make sure to test in GraphQL Playground at http://localhost:8080/playground
- Cookies are automatically handled by browser in playground
- All mutations require authentication (login first)

## Frontend Integration

After backend tests pass, test frontend at:
- http://localhost:3000/profile
- Login and try updating profile information
- Test password change functionality
- Verify all changes persist and reflect in UI