CREATE TYPE "PublicHolidayType" AS ENUM ('NATIONAL', 'RELIGIOUS');

ALTER TABLE "PublicHoliday"
ADD COLUMN "type" "PublicHolidayType" NOT NULL DEFAULT 'NATIONAL';

CREATE TABLE "PublicHolidaySync" (
    "year" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicHolidaySync_pkey" PRIMARY KEY ("year")
);
