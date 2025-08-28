-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('MANDOR', 'ASISTEN', 'MANAGER', 'AREA_MANAGER', 'SATPAM', 'ADMIN');

-- CreateEnum
CREATE TYPE "EmployeeType" AS ENUM ('PERMANENT', 'CONTRACT', 'DAILY', 'SEASONAL');

-- CreateEnum
CREATE TYPE "PanenStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PKS_RECEIVED', 'PKS_WEIGHED');

-- CreateEnum
CREATE TYPE "Ripeness" AS ENUM ('MENTAH', 'MATANG', 'LEWAT_MATANG');

-- CreateEnum
CREATE TYPE "Quality" AS ENUM ('EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'REJECT');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('PENDING', 'SYNCING', 'SYNCED', 'FAILED', 'CONFLICT');

-- CreateEnum
CREATE TYPE "SyncOperation" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'BULK_CREATE', 'BULK_UPDATE');

-- CreateEnum
CREATE TYPE "SyncLogStatus" AS ENUM ('SUCCESS', 'FAILED', 'PENDING', 'CONFLICT');

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'SYNCED',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "estates" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT,
    "area" DECIMAL(65,30),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'SYNCED',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "estates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocks" (
    "id" TEXT NOT NULL,
    "estate_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "area" DECIMAL(65,30),
    "planting_year" INTEGER,
    "palm_count" INTEGER,
    "variety_type" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "latitude" DECIMAL(65,30),
    "longitude" DECIMAL(65,30),
    "elevation" DECIMAL(65,30),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'SYNCED',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "employee_id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "full_name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "password_hash" TEXT,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'SYNCED',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_estates" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "estate_id" TEXT NOT NULL,

    CONSTRAINT "user_estates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "employee_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "position" TEXT,
    "department" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "birth_date" TIMESTAMP(3),
    "hire_date" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "employee_type" "EmployeeType" NOT NULL DEFAULT 'PERMANENT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'SYNCED',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "panen" (
    "id" TEXT NOT NULL,
    "panen_number" TEXT NOT NULL,
    "block_id" TEXT NOT NULL,
    "harvest_date" TIMESTAMP(3) NOT NULL,
    "mandor_id" TEXT NOT NULL,
    "approved_by_id" TEXT,
    "status" "PanenStatus" NOT NULL DEFAULT 'PENDING',
    "approval_date" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "total_employees" INTEGER NOT NULL DEFAULT 0,
    "total_tbs" INTEGER NOT NULL DEFAULT 0,
    "total_weight" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "total_brondolan" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "average_ripeness" TEXT,
    "notes" TEXT,
    "pks_weight" DECIMAL(65,30),
    "bjr" DECIMAL(65,30),
    "oer" DECIMAL(65,30),
    "ker" DECIMAL(65,30),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "panen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "panen_employees" (
    "id" TEXT NOT NULL,
    "panen_id" TEXT NOT NULL,
    "employee_id" TEXT NOT NULL,
    "role" TEXT,
    "tbs_count" INTEGER NOT NULL DEFAULT 0,
    "weight" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "brondolan" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "work_hours" DECIMAL(65,30),
    "overtime_hours" DECIMAL(65,30),
    "check_in_time" TIMESTAMP(3),
    "check_out_time" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'SYNCED',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "panen_employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tbs" (
    "id" TEXT NOT NULL,
    "panen_id" TEXT NOT NULL,
    "block_id" TEXT NOT NULL,
    "recorded_by_id" TEXT NOT NULL,
    "tbs_number" TEXT,
    "weight" DECIMAL(65,30) NOT NULL,
    "ripeness" "Ripeness" NOT NULL,
    "quality" "Quality" NOT NULL DEFAULT 'GOOD',
    "brondolan" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "defects" TEXT,
    "latitude" DECIMAL(65,30),
    "longitude" DECIMAL(65,30),
    "palm_tree_number" TEXT,
    "collection_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "transport_time" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "tbs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_logs" (
    "id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "table_name" TEXT NOT NULL,
    "record_id" TEXT NOT NULL,
    "operation" "SyncOperation" NOT NULL,
    "status" "SyncLogStatus" NOT NULL,
    "error_message" TEXT,
    "synced_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "table_name" TEXT NOT NULL,
    "record_id" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "user_id" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" TEXT,
    "user_agent" TEXT,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "companies_code_key" ON "companies"("code");

-- CreateIndex
CREATE INDEX "idx_companies_code" ON "companies"("code");

-- CreateIndex
CREATE INDEX "idx_companies_active" ON "companies"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "estates_company_id_code_key" ON "estates"("company_id", "code");

-- CreateIndex
CREATE INDEX "idx_estates_company" ON "estates"("company_id");

-- CreateIndex
CREATE INDEX "idx_estates_company_code" ON "estates"("company_id", "code");

-- CreateIndex
CREATE INDEX "idx_estates_active" ON "estates"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "blocks_estate_id_code_key" ON "blocks"("estate_id", "code");

-- CreateIndex
CREATE INDEX "idx_blocks_estate" ON "blocks"("estate_id");

-- CreateIndex
CREATE INDEX "idx_blocks_estate_code" ON "blocks"("estate_id", "code");

-- CreateIndex
CREATE INDEX "idx_blocks_active" ON "blocks"("isActive");

-- CreateIndex
CREATE INDEX "idx_blocks_location" ON "blocks"("latitude", "longitude");

-- CreateIndex
CREATE UNIQUE INDEX "users_employee_id_key" ON "users"("employee_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_company" ON "users"("company_id");

-- CreateIndex
CREATE INDEX "idx_users_role" ON "users"("role");

-- CreateIndex
CREATE INDEX "idx_users_active" ON "users"("isActive");

-- CreateIndex
CREATE INDEX "idx_users_employee_id" ON "users"("employee_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_estates_user_id_estate_id_key" ON "user_estates"("user_id", "estate_id");

-- CreateIndex
CREATE UNIQUE INDEX "employees_employee_id_key" ON "employees"("employee_id");

-- CreateIndex
CREATE INDEX "idx_employees_company" ON "employees"("company_id");

-- CreateIndex
CREATE INDEX "idx_employees_employee_id" ON "employees"("employee_id");

-- CreateIndex
CREATE INDEX "idx_employees_active" ON "employees"("isActive");

-- CreateIndex
CREATE INDEX "idx_employees_type" ON "employees"("employee_type");

-- CreateIndex
CREATE UNIQUE INDEX "panen_panen_number_key" ON "panen"("panen_number");

-- CreateIndex
CREATE INDEX "idx_panen_block" ON "panen"("block_id");

-- CreateIndex
CREATE INDEX "idx_panen_mandor" ON "panen"("mandor_id");

-- CreateIndex
CREATE INDEX "idx_panen_status" ON "panen"("status");

-- CreateIndex
CREATE INDEX "idx_panen_harvest_date" ON "panen"("harvest_date");

-- CreateIndex
CREATE INDEX "idx_panen_sync_status" ON "panen"("sync_status");

-- CreateIndex
CREATE INDEX "idx_panen_date_status" ON "panen"("harvest_date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "panen_employees_panen_id_employee_id_key" ON "panen_employees"("panen_id", "employee_id");

-- CreateIndex
CREATE INDEX "idx_tbs_panen" ON "tbs"("panen_id");

-- CreateIndex
CREATE INDEX "idx_tbs_block" ON "tbs"("block_id");

-- CreateIndex
CREATE INDEX "idx_tbs_recorded_by" ON "tbs"("recorded_by_id");

-- CreateIndex
CREATE INDEX "idx_tbs_collection_time" ON "tbs"("collection_time");

-- CreateIndex
CREATE INDEX "idx_tbs_ripeness" ON "tbs"("ripeness");

-- CreateIndex
CREATE INDEX "idx_tbs_quality" ON "tbs"("quality");

-- CreateIndex
CREATE INDEX "idx_tbs_sync_status" ON "tbs"("sync_status");

-- CreateIndex
CREATE INDEX "idx_sync_logs_device" ON "sync_logs"("device_id");

-- CreateIndex
CREATE INDEX "idx_sync_logs_user" ON "sync_logs"("user_id");

-- CreateIndex
CREATE INDEX "idx_sync_logs_table" ON "sync_logs"("table_name");

-- CreateIndex
CREATE INDEX "idx_sync_logs_status" ON "sync_logs"("status");

-- CreateIndex
CREATE INDEX "idx_sync_logs_synced_at" ON "sync_logs"("synced_at");

-- CreateIndex
CREATE INDEX "idx_audit_logs_table" ON "audit_logs"("table_name");

-- CreateIndex
CREATE INDEX "idx_audit_logs_record" ON "audit_logs"("record_id");

-- CreateIndex
CREATE INDEX "idx_audit_logs_user" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "idx_audit_logs_timestamp" ON "audit_logs"("timestamp");

-- AddForeignKey
ALTER TABLE "estates" ADD CONSTRAINT "estates_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_estate_id_fkey" FOREIGN KEY ("estate_id") REFERENCES "estates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_estates" ADD CONSTRAINT "user_estates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_estates" ADD CONSTRAINT "user_estates_estate_id_fkey" FOREIGN KEY ("estate_id") REFERENCES "estates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panen" ADD CONSTRAINT "panen_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "blocks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panen" ADD CONSTRAINT "panen_mandor_id_fkey" FOREIGN KEY ("mandor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panen" ADD CONSTRAINT "panen_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panen_employees" ADD CONSTRAINT "panen_employees_panen_id_fkey" FOREIGN KEY ("panen_id") REFERENCES "panen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "panen_employees" ADD CONSTRAINT "panen_employees_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbs" ADD CONSTRAINT "tbs_panen_id_fkey" FOREIGN KEY ("panen_id") REFERENCES "panen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbs" ADD CONSTRAINT "tbs_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "blocks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tbs" ADD CONSTRAINT "tbs_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;