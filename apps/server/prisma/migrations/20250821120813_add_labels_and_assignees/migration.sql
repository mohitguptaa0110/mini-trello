-- AlterTable
ALTER TABLE "public"."cards" ADD COLUMN     "labels" TEXT[];

-- AlterTable
ALTER TABLE "public"."users" ADD COLUMN     "avatar" TEXT;

-- CreateTable
CREATE TABLE "public"."card_assignees" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "card_assignees_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "card_assignees_cardId_userId_key" ON "public"."card_assignees"("cardId", "userId");

-- AddForeignKey
ALTER TABLE "public"."card_assignees" ADD CONSTRAINT "card_assignees_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "public"."cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."card_assignees" ADD CONSTRAINT "card_assignees_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
