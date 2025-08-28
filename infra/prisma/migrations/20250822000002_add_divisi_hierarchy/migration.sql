-- Migration: Add Divisi (Division) hierarchy between Estate and Block
-- This migration adds the Divisi table and updates Block relationships
-- Date: 2025-08-22

-- Step 1: Create the divisis table
CREATE TABLE "divisis" (
    "id" TEXT NOT NULL,
    "estate_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "area" DECIMAL(65,30),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    "sync_status" "SyncStatus" NOT NULL DEFAULT 'SYNCED',
    "synced_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "divisis_pkey" PRIMARY KEY ("id")
);

-- Step 2: Create user_divisis table for division-level access control
CREATE TABLE "user_divisis" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "divisi_id" TEXT NOT NULL,

    CONSTRAINT "user_divisis_pkey" PRIMARY KEY ("id")
);

-- Step 3: Add temporary column to blocks table for migration
ALTER TABLE "blocks" ADD COLUMN "divisi_id" TEXT;

-- Step 4: Create default divisions for existing estates
INSERT INTO "divisis" ("id", "estate_id", "code", "name", "description", "created_at", "updated_at")
SELECT 
    gen_random_uuid(), 
    e."id", 
    'DEFAULT', 
    'Divisi Default', 
    'Default division created during migration',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "estates" e;

-- Step 5: Update existing blocks to reference the default divisions
UPDATE "blocks" 
SET "divisi_id" = d."id"
FROM "divisis" d, "estates" e
WHERE "blocks"."estate_id" = e."id" 
  AND d."estate_id" = e."id" 
  AND d."code" = 'DEFAULT';

-- Step 6: Make divisi_id column NOT NULL after data migration
ALTER TABLE "blocks" ALTER COLUMN "divisi_id" SET NOT NULL;

-- Step 7: Drop the old estate_id foreign key constraint and column
ALTER TABLE "blocks" DROP CONSTRAINT "blocks_estate_id_fkey";
ALTER TABLE "blocks" DROP COLUMN "estate_id";

-- Step 8: Create unique constraints
ALTER TABLE "divisis" ADD CONSTRAINT "divisis_estate_id_code_key" UNIQUE ("estate_id", "code");
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_divisi_id_code_key" UNIQUE ("divisi_id", "code");
ALTER TABLE "user_divisis" ADD CONSTRAINT "user_divisis_user_id_divisi_id_key" UNIQUE ("user_id", "divisi_id");

-- Step 9: Create indexes for performance
CREATE INDEX "idx_divisis_estate" ON "divisis"("estate_id");
CREATE INDEX "idx_divisis_estate_code" ON "divisis"("estate_id", "code");
CREATE INDEX "idx_divisis_active" ON "divisis"("isActive");

-- Update block indexes (remove old estate-based indexes, add divisi-based ones)
DROP INDEX "idx_blocks_estate";
DROP INDEX "idx_blocks_estate_code";
CREATE INDEX "idx_blocks_divisi" ON "blocks"("divisi_id");
CREATE INDEX "idx_blocks_divisi_code" ON "blocks"("divisi_id", "code");

-- Step 10: Add foreign key constraints
ALTER TABLE "divisis" ADD CONSTRAINT "divisis_estate_id_fkey" FOREIGN KEY ("estate_id") REFERENCES "estates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_divisi_id_fkey" FOREIGN KEY ("divisi_id") REFERENCES "divisis"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_divisis" ADD CONSTRAINT "user_divisis_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_divisis" ADD CONSTRAINT "user_divisis_divisi_id_fkey" FOREIGN KEY ("divisi_id") REFERENCES "divisis"("id") ON DELETE CASCADE ON UPDATE CASCADE;