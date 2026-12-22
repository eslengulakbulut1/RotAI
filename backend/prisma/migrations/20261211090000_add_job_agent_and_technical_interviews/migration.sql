CREATE TYPE "DiscoveredJobStatus" AS ENUM ('DISCOVERED', 'READY_TO_APPLY', 'APPLIED', 'SKIPPED', 'FAILED');

CREATE TABLE "AgentPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "targetRoles" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "preferredLocations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "targetPortals" TEXT[] NOT NULL DEFAULT ARRAY['Savunma Kariyer', 'LinkedIn', 'Kariyer.net']::TEXT[],
    "minMatchScore" INTEGER NOT NULL DEFAULT 75,
    "autoApplyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "portalCredentialsEncrypted" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastScannedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AgentPreference_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DiscoveredJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "externalId" TEXT,
    "portal" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "location" TEXT,
    "jobUrl" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "matchScore" INTEGER NOT NULL,
    "matchReason" TEXT,
    "missingSkills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "generatedCoverLetter" TEXT,
    "status" "DiscoveredJobStatus" NOT NULL DEFAULT 'DISCOVERED',
    "appliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DiscoveredJob_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "InterviewSession" ALTER COLUMN "applicationId" DROP NOT NULL;
ALTER TABLE "InterviewSession" ADD COLUMN "discoveredJobId" TEXT;
ALTER TABLE "InterviewQuestion" ADD COLUMN "rubric" JSONB;

CREATE UNIQUE INDEX "AgentPreference_userId_key" ON "AgentPreference"("userId");
CREATE UNIQUE INDEX "DiscoveredJob_userId_jobUrl_key" ON "DiscoveredJob"("userId", "jobUrl");
CREATE UNIQUE INDEX "DiscoveredJob_userId_portal_externalId_key" ON "DiscoveredJob"("userId", "portal", "externalId");
CREATE INDEX "DiscoveredJob_userId_status_matchScore_idx" ON "DiscoveredJob"("userId", "status", "matchScore");
CREATE INDEX "InterviewSession_discoveredJobId_createdAt_idx" ON "InterviewSession"("discoveredJobId", "createdAt");

ALTER TABLE "AgentPreference" ADD CONSTRAINT "AgentPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiscoveredJob" ADD CONSTRAINT "DiscoveredJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_discoveredJobId_fkey" FOREIGN KEY ("discoveredJobId") REFERENCES "DiscoveredJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
