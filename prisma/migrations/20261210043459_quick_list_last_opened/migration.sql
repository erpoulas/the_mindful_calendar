-- AlterTable
ALTER TABLE "QuickList" ADD COLUMN     "lastOpenedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Lists made before this count as opened when they were made.
UPDATE "QuickList" SET "lastOpenedAt" = "createdAt";
