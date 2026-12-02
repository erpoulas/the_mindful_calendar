-- AlterTable
ALTER TABLE "QuickList" ADD COLUMN     "isPostIts" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "QuickListItem" ADD COLUMN     "postItId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "QuickListItem_postItId_key" ON "QuickListItem"("postItId");

-- AddForeignKey
ALTER TABLE "QuickListItem" ADD CONSTRAINT "QuickListItem_postItId_fkey" FOREIGN KEY ("postItId") REFERENCES "PostIt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: everyone who already has post-its gets their "Post-its" list,
-- with an item for each post-it, in the post-its' own order.
INSERT INTO "QuickList" ("id", "userId", "name", "isPostIts", "createdAt")
SELECT gen_random_uuid()::text, "userId", 'Post-its', true, now()
FROM "PostIt"
GROUP BY "userId";

INSERT INTO "QuickListItem" ("id", "quickListId", "text", "done", "createdAt", "postItId")
SELECT gen_random_uuid()::text, list."id", postIt."text", false,
       now() + postIt."order" * interval '1 millisecond', postIt."id"
FROM "PostIt" postIt
JOIN "QuickList" list ON list."userId" = postIt."userId" AND list."isPostIts";
