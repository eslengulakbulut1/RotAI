-- CreateEnum
CREATE TYPE "GeneratedCVType" AS ENUM ('GENERAL_OPTIMIZED', 'JOB_TAILORED');

-- CreateEnum
CREATE TYPE "GeneratedCVStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "GeneratedCVReviewStatus" AS ENUM ('DRAFT', 'APPROVED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "GeneratedCV" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceCVId" TEXT NOT NULL,
    "jobId" TEXT,
    "matchResultId" TEXT,
    "type" "GeneratedCVType" NOT NULL,
    "status" "GeneratedCVStatus" NOT NULL DEFAULT 'PENDING',
    "reviewStatus" "GeneratedCVReviewStatus" NOT NULL DEFAULT 'DRAFT',
    "title" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "scopeKey" VARCHAR(255) NOT NULL,
    "content" JSONB,
    "sourceSnapshot" JSONB NOT NULL,
    "jobSnapshot" JSONB,
    "pdfUrl" TEXT,
    "docxUrl" TEXT,
    "aiProvider" TEXT,
    "aiModel" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GeneratedCV_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GeneratedCV_userId_createdAt_idx" ON "GeneratedCV"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "GeneratedCV_sourceCVId_idx" ON "GeneratedCV"("sourceCVId");

-- CreateIndex
CREATE INDEX "GeneratedCV_jobId_idx" ON "GeneratedCV"("jobId");

-- CreateIndex
CREATE INDEX "GeneratedCV_matchResultId_idx" ON "GeneratedCV"("matchResultId");

-- CreateIndex
CREATE UNIQUE INDEX "GeneratedCV_userId_sourceCVId_scopeKey_version_key" ON "GeneratedCV"("userId", "sourceCVId", "scopeKey", "version");

-- AddForeignKey
ALTER TABLE "GeneratedCV" ADD CONSTRAINT "GeneratedCV_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedCV" ADD CONSTRAINT "GeneratedCV_sourceCVId_fkey" FOREIGN KEY ("sourceCVId") REFERENCES "CV"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedCV" ADD CONSTRAINT "GeneratedCV_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GeneratedCV" ADD CONSTRAINT "GeneratedCV_matchResultId_fkey" FOREIGN KEY ("matchResultId") REFERENCES "MatchResult"("id") ON DELETE SET NULL ON UPDATE CASCADE;
