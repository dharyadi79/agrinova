# Agrinova API Documentation

## Overview
The Agrinova API provides comprehensive endpoints for managing palm oil plantation operations, including mobile authentication, gate check operations, and harvest management. It supports both web dashboard and mobile applications with offline-first capabilities.

## Authentication

### Web Dashboard Authentication
All web endpoints require JWT authentication with appropriate role and permission assignments.

### Mobile Authentication (Flutter)
Mobile applications use JWT authentication with device binding and offline support:

#### JWT Mobile Login
```
POST /api/v1/auth/jwt/mobile/login
```

**Headers:**
```
Content-Type: application/json
x-platform: ANDROID  # or IOS
```

**Request Body:**
```json
{
  "username": "mandor1",
  "password": "password123",
  "deviceId": "device-12345-android",
  "deviceFingerprint": "fp-hash-abc123def456",
  "biometricHash": "bio-hash-xyz789",  // Optional
  "rememberDevice": true               // Optional, default: false
}
```

**Response:**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "offlineToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "deviceBinding": "abc123def456...",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "expiresAt": "2024-01-01T12:15:00.000Z",
  "offlineExpiresAt": "2024-01-31T12:00:00.000Z",
  "user": {
    "id": "user-id",
    "username": "mandor1",
    "role": "MANDOR"
  }
}
```

#### Other JWT Mobile Endpoints
- `POST /api/v1/auth/jwt/mobile/refresh` - Refresh JWT mobile tokens
- `POST /api/v1/auth/jwt/mobile/device/register` - Register mobile device
- `POST /api/v1/auth/jwt/mobile/offline/validate` - Validate offline tokens
- `DELETE /api/v1/auth/jwt/mobile/device/{deviceId}/revoke` - Revoke device access
- `PATCH /api/v1/auth/jwt/mobile/device/{deviceId}/trust` - Trust device

## Base URL
```
http://localhost:3001/api/v1
```

## Roles and Permissions
- **satpam**: Can create entries, update vehicle status, and view active vehicles
- **manager**: Can view all data and generate reports
- **area-manager**: Can view data for their area and generate reports

Required Permissions:
- `GATE_CHECK_READ`: Read access to gate check data
- `GATE_CHECK_CREATE`: Create new gate check entries
- `GATE_CHECK_UPDATE`: Update existing gate check entries

## Endpoints

### Get Active Vehicles
```
GET /gate-check/vehicles/active
```
Retrieve all vehicles currently in the estate.

**Response:**
```json
[
  {
    "id": "uuid",
    "posNumber": "POS-01",
    "date": "2024-08-28T00:00:00.000Z",
    "time": "08:30",
    "passed": true,
    "driverName": "Ahmad Supriadi",
    "vehiclePlate": "B 1234 CD",
    "vehicleType": "Truck",
    "vehicleCharacteristics": "Warna biru, logo perusahaan",
    "destinationLocation": "Blok A-01",
    "loadType": "FFB",
    "loadVolume": 12.5,
    "loadOwner": "PT Agrinova",
    "notes": "Kendaraan dalam kondisi baik",
    "entryTime": "2024-08-28T08:30:00.000Z",
    "exitTime": null,
    "status": "LOADING",
    "createdAt": "2024-08-28T08:30:00.000Z",
    "updatedAt": "2024-08-28T08:30:00.000Z",
    "companyId": "uuid"
  }
]
```

### Get Gate Check Statistics
```
GET /gate-check/stats
```
Retrieve statistics for the current day.

**Response:**
```json
{
  "id": "uuid",
  "companyId": "uuid",
  "vehiclesInside": 12,
  "todayEntries": 28,
  "todayExits": 25,
  "pendingExit": 3,
  "averageLoadTime": 95.5,
  "complianceRate": 94.2,
  "date": "2024-08-28T00:00:00.000Z",
  "createdAt": "2024-08-28T00:00:00.000Z",
  "updatedAt": "2024-08-28T10:00:00.000Z"
}
```

### Create Gate Check Entry
```
POST /gate-check/entry
```
Record a new vehicle entry.

**Request Body:**
```json
{
  "posNumber": "POS-01",
  "driverName": "Ahmad Supriadi",
  "vehiclePlate": "B 1234 CD",
  "vehicleType": "Truck",
  "vehicleCharacteristics": "Warna biru, logo perusahaan",
  "destinationLocation": "Blok A-01",
  "loadType": "FFB",
  "loadVolume": 12.5,
  "loadOwner": "PT Agrinova",
  "notes": "Kendaraan dalam kondisi baik",
  "entryTime": "2024-08-28T08:30:00.000Z"
}
```

**Response:**
```json
{
  "id": "uuid",
  "posNumber": "POS-01",
  "date": "2024-08-28T00:00:00.000Z",
  "time": "08:30",
  "passed": true,
  "driverName": "Ahmad Supriadi",
  "vehiclePlate": "B 1234 CD",
  "vehicleType": "Truck",
  "vehicleCharacteristics": "Warna biru, logo perusahaan",
  "destinationLocation": "Blok A-01",
  "loadType": "FFB",
  "loadVolume": 12.5,
  "loadOwner": "PT Agrinova",
  "notes": "Kendaraan dalam kondisi baik",
  "entryTime": "2024-08-28T08:30:00.000Z",
  "exitTime": null,
  "status": "ENTERING",
  "createdAt": "2024-08-28T08:30:00.000Z",
  "updatedAt": "2024-08-28T08:30:00.000Z",
  "companyId": "uuid"
}
```

### Record Vehicle Exit
```
PUT /gate-check/exit/:id
```
Record a vehicle exit.

**Request Body:**
```json
{
  "actualLoad": 12.3,
  "status": "EXITING"
}
```

**Response:**
```json
{
  "id": "uuid",
  "posNumber": "POS-01",
  "date": "2024-08-28T00:00:00.000Z",
  "time": "08:30",
  "passed": true,
  "driverName": "Ahmad Supriadi",
  "vehiclePlate": "B 1234 CD",
  "vehicleType": "Truck",
  "vehicleCharacteristics": "Warna biru, logo perusahaan",
  "destinationLocation": "Blok A-01",
  "loadType": "FFB",
  "loadVolume": 12.5,
  "loadOwner": "PT Agrinova",
  "notes": "Kendaraan dalam kondisi baik",
  "entryTime": "2024-08-28T08:30:00.000Z",
  "exitTime": "2024-08-28T12:30:00.000Z",
  "status": "COMPLETED",
  "createdAt": "2024-08-28T08:30:00.000Z",
  "updatedAt": "2024-08-28T12:30:00.000Z",
  "companyId": "uuid"
}
```

### Get Recent Entries
```
GET /gate-check/entries?limit=10
```
Retrieve recent vehicle entries.

**Response:**
```json
[
  {
    "id": "uuid",
    "posNumber": "POS-01",
    "date": "2024-08-28T00:00:00.000Z",
    "time": "08:30",
    "passed": true,
    "driverName": "Ahmad Supriadi",
    "vehiclePlate": "B 1234 CD",
    "vehicleType": "Truck",
    "vehicleCharacteristics": "Warna biru, logo perusahaan",
    "destinationLocation": "Blok A-01",
    "loadType": "FFB",
    "loadVolume": 12.5,
    "loadOwner": "PT Agrinova",
    "notes": "Kendaraan dalam kondisi baik",
    "entryTime": "2024-08-28T08:30:00.000Z",
    "exitTime": null,
    "status": "LOADING",
    "createdAt": "2024-08-28T08:30:00.000Z",
    "updatedAt": "2024-08-28T08:30:00.000Z",
    "companyId": "uuid"
  }
]
```

### Get Recent Exits
```
GET /gate-check/exits?limit=10
```
Retrieve recent vehicle exits.

**Response:**
```json
[
  {
    "id": "uuid",
    "posNumber": "POS-02",
    "date": "2024-08-28T00:00:00.000Z",
    "time": "10:45",
    "passed": true,
    "driverName": "Budi Santoso",
    "vehiclePlate": "B 5678 EF",
    "vehicleType": "Pickup",
    "vehicleCharacteristics": "Modifikasi roda ganda",
    "destinationLocation": "Pabrik PKS",
    "loadType": "Kernel",
    "loadVolume": 9.8,
    "loadOwner": "PT Kernel Makmur",
    "notes": "",
    "entryTime": "2024-08-28T08:45:00.000Z",
    "exitTime": "2024-08-28T10:45:00.000Z",
    "status": "COMPLETED",
    "createdAt": "2024-08-28T08:45:00.000Z",
    "updatedAt": "2024-08-28T10:45:00.000Z",
    "companyId": "uuid"
  }
]
```

### Search Vehicles
```
GET /gate-check/vehicles/search?q=B1234CD
```
Search vehicles by plate number, driver name, or POS number.

**Response:**
```json
[
  {
    "id": "uuid",
    "posNumber": "POS-01",
    "date": "2024-08-28T00:00:00.000Z",
    "time": "08:30",
    "passed": true,
    "driverName": "Ahmad Supriadi",
    "vehiclePlate": "B 1234 CD",
    "vehicleType": "Truck",
    "vehicleCharacteristics": "Warna biru, logo perusahaan",
    "destinationLocation": "Blok A-01",
    "loadType": "FFB",
    "loadVolume": 12.5,
    "loadOwner": "PT Agrinova",
    "notes": "Kendaraan dalam kondisi baik",
    "entryTime": "2024-08-28T08:30:00.000Z",
    "exitTime": null,
    "status": "LOADING",
    "createdAt": "2024-08-28T08:30:00.000Z",
    "updatedAt": "2024-08-28T08:30:00.000Z",
    "companyId": "uuid"
  }
]
```

### Update Vehicle Status
```
PUT /gate-check/vehicles/:id/status
```
Update the status of a vehicle.

**Request Body:**
```json
{
  "status": "READY_EXIT"
}
```

**Response:**
```json
{
  "id": "uuid",
  "posNumber": "POS-01",
  "date": "2024-08-28T00:00:00.000Z",
  "time": "08:30",
  "passed": true,
  "driverName": "Ahmad Supriadi",
  "vehiclePlate": "B 1234 CD",
  "vehicleType": "Truck",
  "vehicleCharacteristics": "Warna biru, logo perusahaan",
  "destinationLocation": "Blok A-01",
  "loadType": "FFB",
  "loadVolume": 12.5,
  "loadOwner": "PT Agrinova",
  "notes": "Kendaraan dalam kondisi baik",
  "entryTime": "2024-08-28T08:30:00.000Z",
  "exitTime": null,
  "status": "READY_EXIT",
  "createdAt": "2024-08-28T08:30:00.000Z",
  "updatedAt": "2024-08-28T10:00:00.000Z",
  "companyId": "uuid"
}
```

### Get Vehicle by ID
```
GET /gate-check/vehicles/:id
```
Retrieve a specific vehicle by ID.

**Response:**
```json
{
  "id": "uuid",
  "posNumber": "POS-01",
  "date": "2024-08-28T00:00:00.000Z",
  "time": "08:30",
  "passed": true,
  "driverName": "Ahmad Supriadi",
  "vehiclePlate": "B 1234 CD",
  "vehicleType": "Truck",
  "vehicleCharacteristics": "Warna biru, logo perusahaan",
  "destinationLocation": "Blok A-01",
  "loadType": "FFB",
  "loadVolume": 12.5,
  "loadOwner": "PT Agrinova",
  "notes": "Kendaraan dalam kondisi baik",
  "entryTime": "2024-08-28T08:30:00.000Z",
  "exitTime": null,
  "status": "LOADING",
  "createdAt": "2024-08-28T08:30:00.000Z",
  "updatedAt": "2024-08-28T08:30:00.000Z",
  "companyId": "uuid"
}
```

### Get Gate Check History
```
GET /gate-check/history?startDate=2024-08-28&endDate=2024-08-28
```
Retrieve gate check history for a date range.

**Response:**
```json
[
  {
    "id": "uuid",
    "posNumber": "POS-01",
    "date": "2024-08-28T00:00:00.000Z",
    "time": "08:30",
    "passed": true,
    "driverName": "Ahmad Supriadi",
    "vehiclePlate": "B 1234 CD",
    "vehicleType": "Truck",
    "vehicleCharacteristics": "Warna biru, logo perusahaan",
    "destinationLocation": "Blok A-01",
    "loadType": "FFB",
    "loadVolume": 12.5,
    "loadOwner": "PT Agrinova",
    "notes": "Kendaraan dalam kondisi baik",
    "entryTime": "2024-08-28T08:30:00.000Z",
    "exitTime": "2024-08-28T12:30:00.000Z",
    "status": "COMPLETED",
    "createdAt": "2024-08-28T08:30:00.000Z",
    "updatedAt": "2024-08-28T12:30:00.000Z",
    "companyId": "uuid"
  }
]
```

## Status Values
- `ENTERING`: Vehicle has entered the gate
- `INSIDE`: Vehicle is inside the estate
- `LOADING`: Vehicle is being loaded
- `READY_EXIT`: Vehicle is ready to exit
- `EXITING`: Vehicle is exiting the gate
- `COMPLETED`: Vehicle has completed its journey

## Error Responses
All endpoints return standard HTTP status codes:
- `200`: Success
- `400`: Bad request (validation errors)
- `401`: Unauthorized
- `403`: Forbidden (insufficient permissions)
- `404`: Not found
- `500`: Internal server error