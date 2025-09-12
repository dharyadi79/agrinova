import 'package:gql/ast.dart';
import 'package:graphql_flutter/graphql_flutter.dart';

/// GraphQL queries and mutations for authentication
class AuthQueries {
  
  /// Login mutation for mobile devices - Updated for Go GraphQL API
  static const String loginMutation = r'''
    mutation Login($input: LoginInput!) {
      login(input: $input) {
        accessToken
        refreshToken
        offlineToken
        tokenType
        expiresIn
        expiresAt
        refreshExpiresAt
        offlineExpiresAt
        user {
          id
          username
          nama
          email
          role
          companyId
          companyName
          permissions
          profile
          createdAt
          updatedAt
        }
        assignments {
          companies {
            id
            nama
            kodePabrik
            alamat
            latitude
            longitude
            contactPerson
            telepon
            email
            status
            tanggalBerdiri
            luasLahan
            jumlahBlok
            varietasUtama
            kapasitasPabrik
            createdAt
            updatedAt
          }
          estates {
            id
            nama
            kode
            companyId
            areaManager
            manager
            alamat
            latitude
            longitude
            luasTotal
            luasPlantingArea
            jumlahBlok
            varietasUtama
            tahunTanam
            statusOperasional
            createdAt
            updatedAt
          }
          divisions {
            id
            nama
            kode
            estateId
            asisten
            mandor
            luasDivisi
            jumlahBlok
            varietasDominan
            umurTanamanRataRata
            targetProduksi
            statusOperasional
            createdAt
            updatedAt
          }
        }
      }
    }
  ''';

  /// Refresh token mutation
  static const String refreshTokenMutation = r'''
    mutation RefreshToken($input: RefreshTokenInput!) {
      refreshToken(input: $input) {
        accessToken
        refreshToken
        offlineToken
        tokenType
        expiresIn
        expiresAt
        refreshExpiresAt
        offlineExpiresAt
        user {
          id
          username
          nama
          role
          companyId
        }
      }
    }
  ''';

  /// Logout mutation
  static const String logoutMutation = r'''
    mutation Logout($deviceId: String) {
      logout(deviceId: $deviceId) {
        success
        message
      }
    }
  ''';

  /// Validate offline token mutation
  static const String validateOfflineTokenMutation = r'''
    mutation ValidateOfflineToken($input: OfflineValidationInput!) {
      validateOfflineToken(input: $input) {
        success
        valid
        user {
          id
          username
          nama
          role
          companyId
        }
        device {
          deviceId
          trusted
        }
        validUntil
      }
    }
  ''';

  /// Register device mutation
  static const String registerDeviceMutation = r'''
    mutation RegisterDevice($input: DeviceRegistrationInput!) {
      registerDevice(input: $input) {
        success
        deviceId
        trusted
        registeredAt
      }
    }
  ''';

  /// Revoke device mutation
  static const String revokeDeviceMutation = r'''
    mutation RevokeDevice($deviceId: String!) {
      revokeDevice(deviceId: $deviceId) {
        success
        message
      }
    }
  ''';

  /// Trust device mutation
  static const String trustDeviceMutation = r'''
    mutation TrustDevice($deviceId: String!) {
      trustDevice(deviceId: $deviceId) {
        success
        trusted
      }
    }
  ''';

  /// Get current user query
  static const String getCurrentUserQuery = r'''
    query GetCurrentUser {
      me {
        id
        username
        email
        nama
        fullName
        role
        companyId
        companyName
        permissions
        profile
        createdAt
        updatedAt
      }
    }
  ''';

  /// Get user devices query
  static const String getUserDevicesQuery = r'''
    query GetUserDevices {
      userDevices {
        deviceId
        fingerprint
        platform
        osVersion
        appVersion
        trusted
        lastActive
        registeredAt
      }
    }
  ''';

  // Helper methods to create query options

  /// Create login mutation options - Updated for Go GraphQL API
  static MutationOptions loginOptions({
    required String identifier,
    required String password,
    String? deviceId,
    String? deviceFingerprint,
    String platform = 'ANDROID',
    bool rememberDevice = true,
  }) {
    return MutationOptions(
      document: gql(loginMutation),
      variables: {
        'input': {
          'identifier': identifier,
          'password': password,
          if (deviceId != null) 'deviceId': deviceId,
          if (deviceFingerprint != null) 'deviceFingerprint': deviceFingerprint,
          'platform': platform,
          'rememberDevice': rememberDevice,
        },
      },
      errorPolicy: ErrorPolicy.all,
      fetchPolicy: FetchPolicy.networkOnly,
    );
  }

  /// Create refresh token mutation options
  static MutationOptions refreshTokenOptions({
    required String refreshToken,
    required String deviceId,
    required String fingerprint,
  }) {
    return MutationOptions(
      document: gql(refreshTokenMutation),
      variables: {
        'input': {
          'refreshToken': refreshToken,
          'deviceId': deviceId,
          'fingerprint': fingerprint,
        },
      },
      errorPolicy: ErrorPolicy.all,
      fetchPolicy: FetchPolicy.networkOnly,
    );
  }

  /// Create logout mutation options
  static MutationOptions logoutOptions({String? deviceId}) {
    return MutationOptions(
      document: gql(logoutMutation),
      variables: {
        if (deviceId != null) 'deviceId': deviceId,
      },
      errorPolicy: ErrorPolicy.all,
      fetchPolicy: FetchPolicy.networkOnly,
    );
  }

  /// Create validate offline token mutation options
  static MutationOptions validateOfflineTokenOptions({
    required String offlineToken,
    required String deviceId,
    required String fingerprint,
  }) {
    return MutationOptions(
      document: gql(validateOfflineTokenMutation),
      variables: {
        'input': {
          'offlineToken': offlineToken,
          'deviceId': deviceId,
          'fingerprint': fingerprint,
        },
      },
      errorPolicy: ErrorPolicy.all,
      fetchPolicy: FetchPolicy.networkOnly,
    );
  }

  /// Create register device mutation options
  static MutationOptions registerDeviceOptions({
    required String deviceId,
    required String fingerprint,
    required String platform,
    String? osVersion,
    String? appVersion,
  }) {
    return MutationOptions(
      document: gql(registerDeviceMutation),
      variables: {
        'input': {
          'deviceId': deviceId,
          'fingerprint': fingerprint,
          'platform': platform,
          if (osVersion != null) 'osVersion': osVersion,
          if (appVersion != null) 'appVersion': appVersion,
        },
      },
      errorPolicy: ErrorPolicy.all,
      fetchPolicy: FetchPolicy.networkOnly,
    );
  }

  /// Create get current user query options
  static QueryOptions getCurrentUserOptions() {
    return QueryOptions(
      document: gql(getCurrentUserQuery),
      errorPolicy: ErrorPolicy.all,
      fetchPolicy: FetchPolicy.cacheFirst,
    );
  }

  /// Create get user devices query options
  static QueryOptions getUserDevicesOptions() {
    return QueryOptions(
      document: gql(getUserDevicesQuery),
      errorPolicy: ErrorPolicy.all,
      fetchPolicy: FetchPolicy.cacheAndNetwork,
    );
  }
}