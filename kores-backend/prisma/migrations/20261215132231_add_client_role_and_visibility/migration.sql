-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'CLIENT';

-- CreateTable
CREATE TABLE "user_visibilities" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'ALL',
    "allowedDestinations" JSONB NOT NULL DEFAULT '[]',
    "allowedConsignees" JSONB NOT NULL DEFAULT '[]',
    "allowedDatasetIds" JSONB NOT NULL DEFAULT '[]',
    "allowedShipmentIds" JSONB NOT NULL DEFAULT '[]',
    "hiddenShipmentIds" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_visibilities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_visibilities_userId_key" ON "user_visibilities"("userId");

-- AddForeignKey
ALTER TABLE "user_visibilities" ADD CONSTRAINT "user_visibilities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
