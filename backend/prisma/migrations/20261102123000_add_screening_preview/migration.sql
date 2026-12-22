-- Additive migration: preserve all existing jobs, applications, and user data.
CREATE TYPE "ScreeningRecommendation" AS ENUM (
  'INTERVIEW_RECOMMENDED',
  'WAITLIST',
  'REJECTION_RECOMMENDED',
  'REVIEW_REQUIRED'
);

CREATE TABLE "JobScreeningConfig" (
  "jobId" TEXT NOT NULL,
  "minimumMatchScore" INTEGER NOT NULL DEFAULT 70,
  "technicalInterviewQuota" INTEGER NOT NULL DEFAULT 10,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "JobScreeningConfig_pkey" PRIMARY KEY ("jobId")
);

INSERT INTO "JobScreeningConfig" ("jobId", "minimumMatchScore", "technicalInterviewQuota", "updatedAt")
SELECT "id", 70, 10, CURRENT_TIMESTAMP FROM "Job";

CREATE TABLE "ScreeningRun" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "minimumMatchScore" INTEGER NOT NULL,
  "technicalInterviewQuota" INTEGER NOT NULL,
  "algorithmVersion" INTEGER NOT NULL,
  "inputFingerprint" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ScreeningRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ScreeningDecision" (
  "id" TEXT NOT NULL,
  "screeningRunId" TEXT NOT NULL,
  "applicationId" TEXT NOT NULL,
  "matchScore" INTEGER,
  "algorithmVersion" INTEGER NOT NULL,
  "recommendation" "ScreeningRecommendation" NOT NULL,
  "reason" TEXT NOT NULL,
  "scoreSnapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ScreeningDecision_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ScreeningRun_jobId_inputFingerprint_key" ON "ScreeningRun"("jobId", "inputFingerprint");
CREATE INDEX "ScreeningRun_jobId_createdAt_idx" ON "ScreeningRun"("jobId", "createdAt");
CREATE UNIQUE INDEX "ScreeningDecision_screeningRunId_applicationId_key" ON "ScreeningDecision"("screeningRunId", "applicationId");
CREATE INDEX "ScreeningDecision_applicationId_createdAt_idx" ON "ScreeningDecision"("applicationId", "createdAt");

ALTER TABLE "JobScreeningConfig" ADD CONSTRAINT "JobScreeningConfig_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ScreeningRun" ADD CONSTRAINT "ScreeningRun_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ScreeningDecision" ADD CONSTRAINT "ScreeningDecision_screeningRunId_fkey"
  FOREIGN KEY ("screeningRunId") REFERENCES "ScreeningRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ScreeningDecision" ADD CONSTRAINT "ScreeningDecision_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;
