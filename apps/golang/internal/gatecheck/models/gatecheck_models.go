package models

import (
	"time"

	"gorm.io/gorm"

	"agrinovagraphql/server/internal/graphql/generated"
)

// GateCheckRecord represents a gate check entry
type GateCheckRecord struct {
	ID          string                 `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	SatpamID    string                 `json:"satpam_id" gorm:"type:uuid;not null"`
	Satpam      generated.User         `json:"satpam" gorm:"foreignKey:SatpamID"`
	NomorPolisi string                 `json:"nomor_polisi" gorm:"not null"`
	NamaSupir   string                 `json:"nama_supir" gorm:"not null"`
	BlockID     *string                `json:"block_id" gorm:"type:uuid"`
	Block       *generated.Block       `json:"block" gorm:"foreignKey:BlockID"`
	Intent      GateIntent             `json:"intent" gorm:"type:varchar(10);not null"`
	Status      GateStatus             `json:"status" gorm:"type:varchar(20);default:'PENDING'"`
	WaktuMasuk  *time.Time             `json:"waktu_masuk"`
	WaktuKeluar *time.Time             `json:"waktu_keluar"`
	Muatan      *string                `json:"muatan"`
	NomorDo     *string                `json:"nomor_do"`
	CreatedAt   time.Time              `json:"created_at"`
	UpdatedAt   time.Time              `json:"updated_at"`
	DeletedAt   gorm.DeletedAt         `gorm:"index"`
}

// GateIntent enum
type GateIntent string

const (
	GateEntry GateIntent = "ENTRY"
	GateExit  GateIntent = "EXIT"
)

// GateStatus enum
type GateStatus string

const (
	GatePending   GateStatus = "PENDING"
	GateApproved  GateStatus = "APPROVED"
	GateCompleted GateStatus = "COMPLETED"
)

// Business methods for GateCheckRecord entity

// IsEntry checks if this is an entry record
func (g *GateCheckRecord) IsEntry() bool {
	return g.Intent == GateEntry
}

// IsExit checks if this is an exit record
func (g *GateCheckRecord) IsExit() bool {
	return g.Intent == GateExit
}

// IsPending checks if gate check is pending
func (g *GateCheckRecord) IsPending() bool {
	return g.Status == GatePending
}

// IsCompleted checks if gate check is completed
func (g *GateCheckRecord) IsCompleted() bool {
	return g.Status == GateCompleted
}

// CanBeCompleted checks if gate check can be completed
func (g *GateCheckRecord) CanBeCompleted() bool {
	return g.Status == GateApproved || g.Status == GatePending
}

// MarkEntry marks the entry time
func (g *GateCheckRecord) MarkEntry() {
	if g.Intent == GateEntry {
		now := time.Now()
		g.WaktuMasuk = &now
		g.Status = GateApproved
		g.UpdatedAt = now
	}
}

// MarkExit marks the exit time and completes the record
func (g *GateCheckRecord) MarkExit() {
	if g.Intent == GateExit {
		now := time.Now()
		g.WaktuKeluar = &now
		g.Status = GateCompleted
		g.UpdatedAt = now
	}
}

// Complete completes the gate check record
func (g *GateCheckRecord) Complete() {
	g.Status = GateCompleted
	g.UpdatedAt = time.Now()
}

// GetDuration calculates the duration between entry and exit
func (g *GateCheckRecord) GetDuration() *time.Duration {
	if g.WaktuMasuk != nil && g.WaktuKeluar != nil {
		duration := g.WaktuKeluar.Sub(*g.WaktuMasuk)
		return &duration
	}
	return nil
}

// IsOverstay checks if vehicle has overstayed (more than 8 hours)
func (g *GateCheckRecord) IsOverstay() bool {
	if g.WaktuMasuk != nil && g.Status != GateCompleted {
		duration := time.Since(*g.WaktuMasuk)
		return duration.Hours() > 8
	}
	return false
}

// QRToken represents a JWT-signed QR code for gate check operations
type QRToken struct {
	ID                string                  `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	JTI               string                  `json:"jti" gorm:"not null;unique;index"` // JWT ID for validation
	TokenID           string                  `json:"token_id" gorm:"not null;unique;index"` // Alternative token identifier
	GenerationIntent  GateIntent              `json:"generation_intent" gorm:"type:varchar(10);not null"`
	AllowedScan       GateIntent              `json:"allowed_scan" gorm:"type:varchar(10);not null"`
	AllowedAction     GateIntent              `json:"allowed_action" gorm:"type:varchar(10);not null"`
	GeneratedDevice   *string                 `json:"generated_device" gorm:"type:varchar(255)"`
	ScannedDevice     *string                 `json:"scanned_device" gorm:"type:varchar(255)"`
	GenerationDevice  string                  `json:"generation_device" gorm:"type:varchar(255);not null"`
	CurrentUsage      int                     `json:"current_usage" gorm:"default:0"`
	MaxUsage          int                     `json:"max_usage" gorm:"default:1"`
	UsageCount        int                     `json:"usage_count" gorm:"default:0"`
	Status            QRTokenStatus           `json:"status" gorm:"type:varchar(20);default:'ACTIVE'"`
	IsUsed            bool                    `json:"is_used" gorm:"default:false"`
	ExpiresAt         time.Time               `json:"expires_at" gorm:"not null;index"`
	GeneratedAt       time.Time               `json:"generated_at" gorm:"not null"`
	FirstUsedAt       *time.Time              `json:"first_used_at"`
	LastUsedAt        *time.Time              `json:"last_used_at"`
	GuestLogID        *string                 `json:"guest_log_id" gorm:"type:uuid"`
	GeneratedBy       string                  `json:"generated_by" gorm:"type:uuid;not null"`
	GeneratedUserID   string                  `json:"generated_user_id" gorm:"type:uuid;not null"`
	GeneratedUser     generated.User          `json:"generated_user" gorm:"foreignKey:GeneratedUserID"`
	CompanyID         string                  `json:"company_id" gorm:"type:uuid;not null"`
	JWTToken          string                  `json:"jwt_token" gorm:"type:text;not null"`
	TokenHash         string                  `json:"token_hash" gorm:"type:varchar(128);not null"`
	Intent            GateIntent              `json:"intent" gorm:"type:varchar(10);not null"`
	DeviceFingerprint *string                 `json:"device_fingerprint" gorm:"type:text"`
	ValidationMethod  ValidationMethod        `json:"validation_method" gorm:"type:varchar(20);default:'QR_SCAN'"`
	UsageHistory      *string                 `json:"usage_history" gorm:"type:jsonb"`
	SyncStatus        SyncStatus              `json:"sync_status" gorm:"type:varchar(20);default:'PENDING'"`
	CreatedAt         time.Time               `json:"created_at"`
	UpdatedAt         time.Time               `json:"updated_at"`
}

// QRTokenStatus enum
type QRTokenStatus string

const (
	QRTokenActive    QRTokenStatus = "ACTIVE"
	QRTokenUsed      QRTokenStatus = "USED"
	QRTokenExpired   QRTokenStatus = "EXPIRED"
	QRTokenCancelled QRTokenStatus = "CANCELLED"
	QRTokenInvalid   QRTokenStatus = "INVALID"
)

// Business methods for QRToken

// MarkUsed marks the QR token as used by a specific user and device
func (q *QRToken) MarkUsed(userID, deviceID string) {
	now := time.Now()
	q.IsUsed = true
	q.UsageCount++
	q.CurrentUsage++
	q.Status = QRTokenUsed
	q.ScannedDevice = &deviceID
	
	// Set first usage time if not already set
	if q.FirstUsedAt == nil {
		q.FirstUsedAt = &now
	}
	q.LastUsedAt = &now
	q.UpdatedAt = now
	
	// Mark for sync
	q.SyncStatus = SyncPending
}

// IsExpired checks if the QR token has expired
func (q *QRToken) IsExpired() bool {
	return time.Now().After(q.ExpiresAt)
}

// CanBeUsed checks if the QR token can still be used
func (q *QRToken) CanBeUsed() bool {
	return !q.IsUsed && !q.IsExpired() && q.Status == QRTokenActive && q.UsageCount < q.MaxUsage
}

// HasReachedMaxUsage checks if the token has reached its maximum usage limit
func (q *QRToken) HasReachedMaxUsage() bool {
	return q.UsageCount >= q.MaxUsage
}

// GuestQRToken is an alias for QRToken to maintain compatibility with the service layer
type GuestQRToken = QRToken

// GuestLog represents a comprehensive guest entry/exit record
type GuestLog struct {
	ID                string                  `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	GuestID           string                  `json:"guest_id" gorm:"not null"`
	GuestName         string                  `json:"guest_name" gorm:"not null"`
	GuestCompany      *string                 `json:"guest_company"`
	GuestPurpose      string                  `json:"guest_purpose" gorm:"not null"`
	GuestPhone        *string                 `json:"guest_phone"`
	GuestEmail        *string                 `json:"guest_email"`
	DriverName        string                  `json:"driver_name" gorm:"not null"`
	VehiclePlate      string                  `json:"vehicle_plate" gorm:"not null"`
	VehicleType       VehicleType             `json:"vehicle_type" gorm:"type:varchar(20);not null"`
	Purpose           string                  `json:"purpose" gorm:"not null"`
	Destination       *string                 `json:"destination"`
	EstimatedDuration *int                    `json:"estimated_duration"`
	EstimatedExit     *time.Time              `json:"estimated_exit"`
	Status            GuestLogStatus          `json:"status" gorm:"type:varchar(20);default:'INSIDE'"`
	EntryTime         *time.Time              `json:"entry_time"`
	ExitTime          *time.Time              `json:"exit_time"`
	ActualDuration    *int                    `json:"actual_duration"`
	GatePosition      string                  `json:"gate_position" gorm:"not null"`
	EntryGate         *string                 `json:"entry_gate"`
	ExitGate          *string                 `json:"exit_gate"`
	Notes             *string                 `json:"notes"`
	PhotoPath         *string                 `json:"photo_path"`
	QRCodeData        *string                 `json:"qr_code_data"`
	AuthorizedUserID  string                  `json:"authorized_user_id" gorm:"type:uuid;not null"`
	AuthorizedUser    generated.User       `json:"authorized_user" gorm:"foreignKey:AuthorizedUserID"`
	CreatedUserID     string                  `json:"created_user_id" gorm:"type:uuid;not null"`
	CreatedUser       generated.User       `json:"created_user" gorm:"foreignKey:CreatedUserID"`
	CompanyID         string                  `json:"company_id" gorm:"type:uuid;not null"`
	Company           generated.Company    `json:"company" gorm:"foreignKey:CompanyID"`
	DeviceID          string                  `json:"device_id" gorm:"not null"`
	QRTokens          []QRToken               `json:"qr_tokens" gorm:"foreignKey:GuestLogID"`
	Photos            []GateCheckPhoto        `json:"photos" gorm:"foreignKey:RelatedRecordID"`
	SyncStatus        SyncStatus              `json:"sync_status" gorm:"type:varchar(20);default:'PENDING'"`
	CreatedAt         time.Time               `json:"created_at"`
	UpdatedAt         time.Time               `json:"updated_at"`
}

// GuestLogStatus enum
type GuestLogStatus string

const (
	GuestInside    GuestLogStatus = "INSIDE"
	GuestExited    GuestLogStatus = "EXITED"
	GuestOverstay  GuestLogStatus = "OVERSTAY"
	GuestCancelled GuestLogStatus = "CANCELLED"
)

// VehicleType enum
type VehicleType string

const (
	VehicleCar       VehicleType = "CAR"
	VehicleTruck     VehicleType = "TRUCK"
	VehicleMotorbike VehicleType = "MOTORBIKE"
	VehicleBus       VehicleType = "BUS"
	VehicleOther     VehicleType = "OTHER"
)

// GateCheckPhoto represents photos associated with gate check records
type GateCheckPhoto struct {
	ID                  string                `json:"id" gorm:"primaryKey;type:uuid;default:gen_random_uuid()"`
	PhotoID             string                `json:"photo_id" gorm:"not null"`
	RelatedRecordType   RecordType            `json:"related_record_type" gorm:"type:varchar(50);not null"`
	RelatedRecordID     string                `json:"related_record_id" gorm:"type:uuid;not null"`
	FilePath            string                `json:"file_path" gorm:"not null"`
	FileName            string                `json:"file_name" gorm:"not null"`
	FileSize            int64                 `json:"file_size" gorm:"not null"`
	FileExtension       string                `json:"file_extension" gorm:"not null"`
	MimeType            string                `json:"mime_type" gorm:"not null"`
	PhotoType           PhotoType             `json:"photo_type" gorm:"type:varchar(20);not null"`
	PhotoQuality        PhotoQuality          `json:"photo_quality" gorm:"type:varchar(20);not null"`
	CompressionApplied  bool                  `json:"compression_applied" gorm:"default:false"`
	Latitude            *float64              `json:"latitude"`
	Longitude           *float64              `json:"longitude"`
	TakenAt             time.Time             `json:"taken_at" gorm:"not null"`
	CameraUsed          *string               `json:"camera_used"`
	Description         *string               `json:"description"`
	Metadata            *string               `json:"metadata" gorm:"type:jsonb"`
	CreatedUserID       string                `json:"created_user_id" gorm:"type:uuid;not null"`
	CreatedUser         generated.User     `json:"created_user" gorm:"foreignKey:CreatedUserID"`
	DeviceID            string                `json:"device_id" gorm:"not null"`
	LocalPath           string                `json:"local_path" gorm:"not null"`
	CloudPath           *string               `json:"cloud_path"`
	FileHash            string                `json:"file_hash" gorm:"not null"`
	SyncStatus          SyncStatus            `json:"sync_status" gorm:"type:varchar(20);default:'PENDING'"`
	CreatedAt           time.Time             `json:"created_at"`
	UpdatedAt           time.Time             `json:"updated_at"`
}

// PhotoType enum
type PhotoType string

const (
	PhotoEntry    PhotoType = "ENTRY"
	PhotoExit     PhotoType = "EXIT"
	PhotoVehicle  PhotoType = "VEHICLE"
	PhotoDocument PhotoType = "DOCUMENT"
	PhotoGeneral  PhotoType = "GENERAL"
)

// PhotoQuality enum
type PhotoQuality string

const (
	PhotoQualityLow    PhotoQuality = "LOW"
	PhotoQualityMedium PhotoQuality = "MEDIUM"
	PhotoQualityHigh   PhotoQuality = "HIGH"
	PhotoQualityUltra  PhotoQuality = "ULTRA"
)

// RecordType enum
type RecordType string

const (
	RecordTypeGuestLog         RecordType = "GUEST_LOG"
	RecordTypeGateCheckRecord  RecordType = "GATE_CHECK_RECORD"
	RecordTypeQRScan          RecordType = "QR_SCAN"
	RecordTypeSecurityIncident RecordType = "SECURITY_INCIDENT"
	RecordTypeEquipmentCheck   RecordType = "EQUIPMENT_CHECK"
)

// SyncStatus enum
type SyncStatus string

const (
	SyncPending    SyncStatus = "PENDING"
	SyncInProgress SyncStatus = "IN_PROGRESS"
	SyncCompleted  SyncStatus = "COMPLETED"
	SyncFailed     SyncStatus = "FAILED"
)

// ValidationMethod enum for QR token validation methods
type ValidationMethod string

const (
	ValidationQRScan ValidationMethod = "QR_SCAN"
	ValidationManual ValidationMethod = "MANUAL"
	ValidationBatch  ValidationMethod = "BATCH"
)

// Request/Response models

// CreateGateCheckRequest represents input for creating gate check records
type CreateGateCheckRequest struct {
	SatpamID    string      `json:"satpam_id" validate:"required,uuid"`
	NomorPolisi string      `json:"nomor_polisi" validate:"required,min=3,max=20"`
	NamaSupir   string      `json:"nama_supir" validate:"required,min=2,max=255"`
	BlockID     *string     `json:"block_id,omitempty" validate:"omitempty,uuid"`
	Intent      GateIntent  `json:"intent" validate:"required"`
	Muatan      *string     `json:"muatan,omitempty" validate:"omitempty,max=500"`
	NomorDo     *string     `json:"nomor_do,omitempty" validate:"omitempty,max=50"`
}

// UpdateGateCheckRequest represents input for updating gate check records
type UpdateGateCheckRequest struct {
	ID          string  `json:"id" validate:"required,uuid"`
	NomorPolisi *string `json:"nomor_polisi,omitempty" validate:"omitempty,min=3,max=20"`
	NamaSupir   *string `json:"nama_supir,omitempty" validate:"omitempty,min=2,max=255"`
	BlockID     *string `json:"block_id,omitempty" validate:"omitempty,uuid"`
	Muatan      *string `json:"muatan,omitempty" validate:"omitempty,max=500"`
	NomorDo     *string `json:"nomor_do,omitempty" validate:"omitempty,max=50"`
}

// GenerateQRTokenRequest represents input for generating QR tokens
type GenerateQRTokenRequest struct {
	Intent        GateIntent `json:"intent" validate:"required"`
	GuestLogID    *string    `json:"guest_log_id,omitempty" validate:"omitempty,uuid"`
	DeviceID      string     `json:"device_id" validate:"required"`
	ExpiryMinutes int        `json:"expiry_minutes" validate:"min=5,max=1440"` // 5 minutes to 24 hours
	Metadata      *string    `json:"metadata,omitempty"`
}

// UseQRTokenRequest represents input for using QR tokens
type UseQRTokenRequest struct {
	Token     string      `json:"token" validate:"required"`
	Intent    GateIntent  `json:"intent" validate:"required"`
	DeviceID  string      `json:"device_id" validate:"required"`
	Latitude  *float64    `json:"latitude,omitempty"`
	Longitude *float64    `json:"longitude,omitempty"`
	Context   *string     `json:"context,omitempty"`
}

// QRTokenUsage represents the result of QR token usage
type QRTokenUsage struct {
	Success   bool         `json:"success"`
	Token     *QRToken     `json:"token,omitempty"`
	GuestLog  *GuestLog    `json:"guest_log,omitempty"`
	Message   string       `json:"message"`
	Error     *string      `json:"error,omitempty"`
	UsedAt    time.Time    `json:"used_at"`
}

// QRTokenValidation represents QR token validation result
type QRTokenValidation struct {
	IsValid           bool         `json:"is_valid"`
	Token             *QRToken     `json:"token,omitempty"`
	Message           string       `json:"message"`
	AllowedOperations []GateIntent `json:"allowed_operations"`
}

// CreateGuestLogRequest represents input for creating guest logs
type CreateGuestLogRequest struct {
	GuestName         string       `json:"guest_name" validate:"required,min=2,max=255"`
	GuestCompany      *string      `json:"guest_company,omitempty" validate:"omitempty,max=255"`
	GuestPurpose      string       `json:"guest_purpose" validate:"required,min=2,max=500"`
	GuestPhone        *string      `json:"guest_phone,omitempty" validate:"omitempty,max=20"`
	DriverName        string       `json:"driver_name" validate:"required,min=2,max=255"`
	VehiclePlate      string       `json:"vehicle_plate" validate:"required,min=3,max=20"`
	VehicleType       VehicleType  `json:"vehicle_type" validate:"required"`
	Purpose           string       `json:"purpose" validate:"required,min=2,max=500"`
	Destination       *string      `json:"destination,omitempty" validate:"omitempty,max=255"`
	EstimatedDuration *int         `json:"estimated_duration,omitempty" validate:"omitempty,min=5,max=1440"`
	GatePosition      string       `json:"gate_position" validate:"required,max=50"`
	DeviceID          string       `json:"device_id" validate:"required"`
	Notes             *string      `json:"notes,omitempty" validate:"omitempty,max=1000"`
	QRTokenID         *string      `json:"qr_token_id,omitempty" validate:"omitempty,uuid"`
}

// CompleteGuestVisitRequest represents input for completing guest visits
type CompleteGuestVisitRequest struct {
	GuestLogID string  `json:"guest_log_id" validate:"required,uuid"`
	ExitGate   string  `json:"exit_gate" validate:"required,max=50"`
	DeviceID   string  `json:"device_id" validate:"required"`
	Notes      *string `json:"notes,omitempty" validate:"omitempty,max=1000"`
	QRTokenID  *string `json:"qr_token_id,omitempty" validate:"omitempty,uuid"`
}

// QRTokenQuery represents query parameters for QR tokens
type QRTokenQuery struct {
	DeviceID       *string        `json:"device_id,omitempty"`
	Status         *QRTokenStatus `json:"status,omitempty"`
	Intent         *GateIntent    `json:"intent,omitempty"`
	IncludeExpired bool           `json:"include_expired"`
	Limit          int            `json:"limit" validate:"min=1,max=1000"`
}

// Error types
type GateCheckError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Field   string `json:"field,omitempty"`
}

func (e *GateCheckError) Error() string {
	return e.Message
}

// Error codes
const (
	ErrGateCheckNotFound     = "GATE_CHECK_NOT_FOUND"
	ErrInvalidSatpam         = "INVALID_SATPAM"
	ErrQRTokenNotFound       = "QR_TOKEN_NOT_FOUND"
	ErrQRTokenExpired        = "QR_TOKEN_EXPIRED"
	ErrQRTokenUsed           = "QR_TOKEN_USED"
	ErrInvalidIntent         = "INVALID_INTENT"
	ErrIntentMismatch        = "INTENT_MISMATCH"
	ErrGuestLogNotFound      = "GUEST_LOG_NOT_FOUND"
	ErrGuestAlreadyExited    = "GUEST_ALREADY_EXITED"
	ErrInvalidQRToken        = "INVALID_QR_TOKEN"
	ErrDeviceNotAuthorized   = "DEVICE_NOT_AUTHORIZED"
)

func NewGateCheckError(code, message, field string) *GateCheckError {
	return &GateCheckError{
		Code:    code,
		Message: message,
		Field:   field,
	}
}