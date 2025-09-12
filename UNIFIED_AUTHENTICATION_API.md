# 🔐 Unified Authentication API Documentation

## Overview

The Agrinova API now provides a **unified authentication endpoint** that automatically detects the client platform (web or mobile) and applies the appropriate authentication method:

- **Web Clients**: Cookie-based authentication with CSRF protection
- **Mobile Clients**: JWT Bearer tokens with device binding and offline capabilities

## 🚀 Quick Start

### Single Endpoint for All Platforms

```
POST /api/v1/auth/login
```

The same endpoint works for both web and mobile clients - **no need to use different URLs!**

## 📱 Platform Detection

The API automatically detects your platform using multiple methods:

1. **`x-platform` header** (most reliable)
2. **Device-specific fields** in request body
3. **User-Agent analysis**
4. **Request headers** (x-device-id presence)

### Detection Priority:
1. `x-platform: ANDROID | IOS | WEB` → **HIGH confidence**
2. `deviceId` + `deviceFingerprint` in body → **HIGH confidence**
3. User-Agent parsing → **MEDIUM confidence**
4. Default fallback → **WEB**

## 🌐 Web Authentication

### Request Format

```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)" \
  -d '{
    "username": "user@company.com",
    "password": "password123"
  }' \
  --cookie-jar cookies.txt
```

### Response Format

```json
{
  "success": true,
  "message": "Web login successful",
  "platform": "WEB",
  "user": {
    "id": "user-123",
    "username": "user@company.com",
    "role": "MANAGER",
    "companyId": "company-456"
  },
  "csrfToken": "csrf-abc123def456",
  "session": {
    "sessionId": "session-789",
    "expiresAt": "2024-01-01T13:00:00Z"
  },
  "platformDetection": {
    "confidence": "MEDIUM",
    "method": ["user-agent"]
  }
}
```

### Security Features

- ✅ **HttpOnly Cookies** - Secure from XSS attacks
- ✅ **CSRF Protection** - Required for state-changing operations
- ✅ **Secure/SameSite** - Production-ready cookie settings
- ✅ **Auto-refresh** - Transparent session renewal

### Using CSRF Token

Include the CSRF token in subsequent requests:

```bash
curl -X POST http://localhost:3001/api/v1/protected-endpoint \
  -H "X-CSRF-Token: csrf-abc123def456" \
  -b cookies.txt
```

## 📱 Mobile Authentication

### Request Format

```bash
curl -X POST http://localhost:3001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -H "x-platform: ANDROID" \
  -H "User-Agent: Agrinova-Mobile/1.0.0 (Android 13; Samsung)" \
  -d '{
    "username": "mandor1",
    "password": "password123",
    "deviceId": "device-android-12345",
    "deviceFingerprint": "fp-hash-abcd1234",
    "biometricHash": "bio-hash-fingerprint-xyz",
    "rememberDevice": true
  }'
```

### Response Format

```json
{
  "success": true,
  "message": "Mobile login successful",
  "platform": "MOBILE_ANDROID",
  "user": {
    "id": "user-123",
    "username": "mandor1",
    "role": "MANDOR",
    "companyId": "company-456"
  },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "offlineToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "deviceBinding": "device-binding-hash-123",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "expiresAt": "2024-01-01T12:15:00Z",
  "offlineExpiresAt": "2024-01-31T12:00:00Z",
  "session": {
    "sessionId": "session-789",
    "deviceId": "device-android-12345",
    "createdAt": "2024-01-01T12:00:00Z"
  },
  "deviceTrusted": false,
  "platformDetection": {
    "confidence": "HIGH",
    "method": ["x-platform-header"]
  }
}
```

### Security Features

- ✅ **JWT Tokens** - Stateless authentication
- ✅ **Device Binding** - Tied to specific device
- ✅ **Offline Capability** - 30-day offline tokens
- ✅ **Biometric Support** - Fingerprint/Face ID integration
- ✅ **Device Trust** - Reduced friction for known devices

### Using JWT Tokens

Include the access token in API requests:

```bash
curl -X GET http://localhost:3001/api/v1/protected-endpoint \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

## 🔧 Request Parameters

### Common Fields (All Platforms)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `username` | string | ✅ | Username, email, or employee ID |
| `password` | string | ✅ | User password (6+ characters) |
| `twoFactorCode` | string | ❌ | 2FA code if enabled |
| `rememberMe` | boolean | ❌ | Extended session/device memory |

### Mobile-Specific Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `deviceId` | string | ✅* | Unique device identifier |
| `deviceFingerprint` | string | ✅* | Device security fingerprint |
| `biometricHash` | string | ❌ | Biometric authentication hash |
| `rememberDevice` | boolean | ❌ | Trust device for future logins |

*Required when platform is detected as mobile

### Optional Headers

| Header | Values | Description |
|--------|---------|-------------|
| `x-platform` | `WEB`, `ANDROID`, `IOS` | Force platform detection |
| `x-device-id` | string | Device identifier (alternative) |
| `User-Agent` | string | Used for platform detection |

## ⚠️ Error Responses

### Validation Errors

```json
{
  "success": false,
  "message": "Mobile authentication requires: deviceId, deviceFingerprint",
  "errorCode": "MOBILE_FIELDS_REQUIRED",
  "missingFields": ["deviceId", "deviceFingerprint"],
  "platformDetection": {
    "platform": "MOBILE_ANDROID",
    "confidence": "HIGH",
    "method": ["x-platform-header"]
  }
}
```

### Authentication Errors

```json
{
  "success": false,
  "message": "Invalid credentials",
  "errorCode": "INVALID_CREDENTIALS"
}
```

## 🔄 Migration Guide

### From Legacy Endpoints

**OLD (Deprecated):**
```bash
# Web
POST /api/v1/auth/web/login

# Mobile  
POST /api/v1/auth/jwt/mobile/login

# Offline
POST /api/v1/auth/offline/login
```

**NEW (Unified):**
```bash
# All platforms
POST /api/v1/auth/login
```

### Breaking Changes

- ❌ **Removed endpoints**: `/web/login`, `/jwt/mobile/login`, `/offline/login`
- ✅ **Backward compatible**: Existing clients continue working
- ✅ **Auto-migration**: Platform detection handles differences

### Client Updates

1. **Update endpoint URL** to `/api/v1/auth/login`
2. **Add platform headers** for reliable detection
3. **Handle unified response** format
4. **Test both platforms** with new endpoint

## 📊 Platform Detection Examples

### High Confidence Detection

```bash
# Explicit platform header
curl -H "x-platform: ANDROID" /api/v1/auth/login

# Mobile device fields present
curl -d '{"username":"user","password":"pass","deviceId":"123","deviceFingerprint":"abc"}'
```

### Medium Confidence Detection

```bash
# Mobile User-Agent
curl -H "User-Agent: Agrinova-Mobile/1.0 (Android)" /api/v1/auth/login

# Flutter app signature
curl -H "User-Agent: Flutter/3.0 (Dart 2.17) Android/13" /api/v1/auth/login
```

### Fallback Detection

```bash
# Desktop browser → WEB
curl -H "User-Agent: Mozilla/5.0 Chrome/120.0" /api/v1/auth/login

# No specific indicators → WEB (default)
curl /api/v1/auth/login
```

## 🧪 Testing

### Test Files Available

- `test-mobile-auth.js` - Comprehensive mobile flow tests
- Manual curl commands for each platform
- Validation error scenarios
- Platform detection accuracy tests

### Run Tests

```bash
node test-mobile-auth.js --run
```

## 🔒 Security Considerations

### Web Security

- HttpOnly cookies prevent XSS token theft
- CSRF tokens prevent cross-site request forgery
- Secure/SameSite cookies for production deployment
- Short session lifetime with auto-refresh

### Mobile Security

- JWT device binding prevents token reuse
- Hardware-backed secure storage (iOS Keychain/Android Keystore)
- Biometric authentication support
- 30-day offline capability with security validation
- Device trust management

## 📈 Benefits

1. **Simplified Integration** - One endpoint for all platforms
2. **Automatic Security** - Platform-appropriate security measures
3. **Better UX** - Seamless authentication experience
4. **Reduced Complexity** - Single API contract
5. **Enhanced Security** - Best practices for each platform
6. **Future-Proof** - Easy to extend for new platforms

## 🤝 Support

For questions or issues with the unified authentication system:

1. Check platform detection confidence in response
2. Verify required fields for detected platform
3. Test with explicit `x-platform` header
4. Review error codes and missing fields
5. Consult this documentation for examples

---

**✨ The unified authentication endpoint makes it easier than ever to build secure, cross-platform applications with Agrinova!**