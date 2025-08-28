-- Rollback Migration: Remove Divisi hierarchy and restore Estate → Block relationship
-- This rollback script reverses the divisi hierarchy changes
-- Date: 2025-08-22
-- WARNING: This will remove all division data and restore blocks to reference estates directly

-- Step 1: Add back estate_id column to blocks table
ALTER TABLE "blocks" ADD COLUMN "estate_id" TEXT;

-- Step 2: Populate estate_id from divisi relationship
UPDATE "blocks" 
SET "estate_id" = d."estate_id"
FROM "divisis" d
WHERE "blocks"."divisi_id" = d."id";

-- Step 3: Make estate_id NOT NULL
ALTER TABLE "blocks" ALTER COLUMN "estate_id" SET NOT NULL;

-- Step 4: Drop divisi-related foreign key constraints
ALTER TABLE "blocks" DROP CONSTRAINT "blocks_divisi_id_fkey";
ALTER TABLE "user_divisis" DROP CONSTRAINT "user_divisis_user_id_fkey";
ALTER TABLE "user_divisis" DROP CONSTRAINT "user_divisis_divisi_id_fkey";
ALTER TABLE "divisis" DROP CONSTRAINT "divisis_estate_id_fkey";

-- Step 5: Drop unique constraints
ALTER TABLE "blocks" DROP CONSTRAINT "blocks_divisi_id_code_key";
ALTER TABLE "user_divisis" DROP CONSTRAINT "user_divisis_user_id_divisi_id_key";
ALTER TABLE "divisis" DROP CONSTRAINT "divisis_estate_id_code_key";

-- Step 6: Drop divisi-related indexes
DROP INDEX "idx_blocks_divisi";
DROP INDEX "idx_blocks_divisi_code";
DROP INDEX "idx_divisis_estate";
DROP INDEX "idx_divisis_estate_code"; 
DROP INDEX "idx_divisis_active";

-- Step 7: Recreate original block indexes
CREATE INDEX "idx_blocks_estate" ON "blocks"("estate_id");
CREATE INDEX "idx_blocks_estate_code" ON "blocks"("estate_id", "code");

-- Step 8: Drop divisi_id column from blocks
ALTER TABLE "blocks" DROP COLUMN "divisi_id";

-- Step 9: Recreate original unique constraint for blocks
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_estate_id_code_key" UNIQUE ("estate_id", "code");

-- Step 10: Recreate original foreign key constraint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_estate_id_fkey" FOREIGN KEY ("estate_id") REFERENCES "estates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Step 11: Drop divisi-related tables
DROP TABLE "user_divisis";
DROP TABLE "divisis";