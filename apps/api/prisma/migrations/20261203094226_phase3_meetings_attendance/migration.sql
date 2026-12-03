-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('PENDING', 'AVAILABLE', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "UnavailabilityReason" AS ENUM ('ON_DUTY', 'LEAVE', 'ABSENT', 'OTHER');

-- AlterTable
ALTER TABLE "Meeting" ADD COLUMN     "departmentId" UUID;

-- AlterTable
ALTER TABLE "MeetingParticipant" ADD COLUMN     "attendanceMarkedAt" TIMESTAMP(3),
ADD COLUMN     "attendanceMarkedById" UUID,
ADD COLUMN     "availability" "AvailabilityStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "availabilityNote" TEXT,
ADD COLUMN     "unavailableReason" "UnavailabilityReason";

-- AlterTable
ALTER TABLE "RescheduleRequest" ADD COLUMN     "decidedNote" TEXT,
ADD COLUMN     "pendingKey" TEXT;

-- CreateIndex
CREATE INDEX "Meeting_departmentId_idx" ON "Meeting"("departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "RescheduleRequest_pendingKey_key" ON "RescheduleRequest"("pendingKey");

-- CreateIndex
CREATE UNIQUE INDEX "Session_meetingId_studentId_key" ON "Session"("meetingId", "studentId");

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingParticipant" ADD CONSTRAINT "MeetingParticipant_attendanceMarkedById_fkey" FOREIGN KEY ("attendanceMarkedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

