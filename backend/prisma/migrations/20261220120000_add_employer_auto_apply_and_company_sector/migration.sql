ALTER TABLE "Application" ADD COLUMN "autoApplied" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Company" ADD COLUMN "sector" TEXT;
