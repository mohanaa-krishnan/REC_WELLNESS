# Antigravity Build Prompt — Phase 3: Core Mentoring Flow

**Model to select: Claude Sonnet 5.5 Medium.**
Use **Claude Opus 5.5 Medium** only if a Prisma migration or RBAC scoping change gets stuck.
Use **Gemini 4 Hydrogen High** for a whole-repo review, not for the main build.
Do not use Gemini 4 Neon or Carbon for this phase.

---

## 0. Context

You are continuing an existing, working monorepo. Do **not** rebuild it and do **not** change its stack.

Repository:

```text
~/Projects/rec-wellness-kickoff/rec-wellness
```

Read these first, fully:

- `README.md`
- `docs/product-spec.md`
- `docs/tech-stack-guide.md`
- `docs/RUN_ON_OTHER_MACHINE.md`
- `docs/SECURITY.md`
- `apps/api/prisma/schema.prisma`
- `packages/shared-types/src/permissions.ts`
- `apps/api/src/rbac/access-policy.service.ts`

Current state: Phase 1–2 is complete and running locally.

- Auth, JWT access/refresh rotation, Argon2, RBAC, audit logs
- Users, departments, mentor allocations
- Admin portal: login, overview, users, departments, allocations
- Mobile: login, role-routed shells with placeholder tabs
- PostgreSQL 18 is running locally with the schema migrated and seeded
- Redis is running
- 48 tests pass; typecheck, lint and build pass

Phase 3 adds the **end-to-end weekly mentoring workflow without AI or audio**. This is the phase the tech-stack guide calls “Core mentoring”: weekly schedules, availability acknowledgement, attendance, session records and dashboards. It must work completely without transcription, summaries or push notifications.

---

## 1. Environment (already installed — do not reinstall)

- Node 22 at `~/.local/node22/bin`
- pnpm 9.15 at `~/.local/bin`
- PostgreSQL 18 at `127.0.0.1:5432`, user `rec`, database `rec_wellness`, trust auth (no password)
- Redis at `127.0.0.1:6379`
- Dependencies are already installed; `node_modules` exists
- `apps/api/.env` already points at the local database

Start every shell with:

```bash
source ~/Projects/rec-wellness-kickoff/env.sh
cd ~/Projects/rec-wellness-kickoff/rec-wellness
```

If the database is not running:

```bash
~/Projects/rec-wellness-kickoff/start-services.sh
```

Do **not** run `pnpm install` unless a dependency genuinely changes. Do **not** use Docker. Do **not** modify system Node, Postgres or Redis.

Ports 3000, 4000 and 8081 may already be occupied by the base app. Stop those app processes before starting dev servers. Never stop Postgres or Redis.

---

## 2. Scope — build exactly this

### 2.1 Data model changes

The schema already contains `Meeting`, `MeetingParticipant`, `Session`, `RescheduleRequest`, `Notification`, `AuditLog`, `MentorRemark` and all enums. Extend it only as needed:

- `Meeting`
  - add `departmentId String? @db.Uuid` with relation to `Department` and an index
  - add `createdAt`/`updatedAt` are already present
- `MeetingParticipant`
  - add `availability` enum `AvailabilityStatus` = `PENDING | AVAILABLE | UNAVAILABLE`
  - add `unavailableReason` enum `UnavailabilityReason?` = `ON_DUTY | LEAVE | ABSENT | OTHER`
  - add `availabilityNote String?`
  - add `attendanceMarkedAt DateTime?`
  - add `attendanceMarkedById String? @db.Uuid` with relation to `User`
  - keep the unique `[meetingId, studentId]`
- `Session`
  - add `@@unique([meetingId, studentId])` so one mentee cannot have two session records for the same meeting
  - `mentorRemark` already exists; keep it
- `RescheduleRequest`
  - already has statuses; add `decidedNote String?` if useful
- `Notification`
  - already exists; use it for in-app notifications only

Add a migration:

```bash
pnpm --filter @rec/api exec prisma migrate dev --name phase3_meetings_attendance
```

Commit the migration. Update `packages/shared-types/src/enums.ts` to match exactly. Update `seed.ts` to continue producing idempotent demo data.

### 2.2 Permissions

Extend `packages/shared-types/src/permissions.ts`:

- `MEETING_LIST`, `MEETING_READ`, `MEETING_CREATE`, `MEETING_MANAGE`
- `ATTENDANCE_MARK`
- `SESSION_LIST`, `SESSION_READ`, `SESSION_MANAGE`
- `RESCHEDULE_REQUEST`, `RESCHEDULE_DECIDE`
- `DASHBOARD_READ`
- `NOTIFICATION_READ`

Role map:

- **SUPER_ADMIN**: all
- **HOD**: meeting create/manage/list/read, attendance mark, session list/read/manage, reschedule decide, dashboard, notifications — **department scoped only**
- **FACULTY_MENTOR**: meeting list/read, attendance mark, session list/read/manage, reschedule request, dashboard, notifications — **only own mentees**
- **STUDENT**: meeting list/read, session list/read, reschedule request, dashboard, notifications — **self only**
- **COUNSELLOR**: no meeting workflow access in this phase

Every endpoint needs both the permission and a resource-level check in `AccessPolicyService` or a module-specific policy. Never rely on the UI.

### 2.3 API endpoints (prefix `/api/v1`)

Implement, with DTO validation, Swagger decorators and tests:

**Meetings**

- `GET /meetings/my` — role-aware list for the current user (student: own meetings; mentor: meetings for own mentees; HOD/Admin: department/all)
- `GET /meetings` — filters: `weekStart`, `departmentId`, `status`, `page`, `pageSize`; scoped
- `POST /meetings` — HOD/Admin creates a meeting for a department with title, weekStart, scheduledStart, scheduledEnd, mode; automatically creates `MeetingParticipant` rows for every active mentee in that department using their active allocation mentor
- `GET /meetings/:id` — detail with participants, mentor, attendance and sessions
- `PATCH /meetings/:id` — HOD/Admin edit schedule/status
- `POST /meetings/:id/acknowledge` — student sets `availability` (`AVAILABLE`/`UNAVAILABLE`), reason and note; only for their own participant row
- `POST /meetings/:id/attendance` — mentor marks attendance for their participants: `ATTENDED | ABSENT | ON_DUTY | LEAVE`; sets `attendanceMarkedAt` and `attendanceMarkedById`
- `POST /meetings/:id/reschedule` — mentor or HOD requests a new time/mode with reason; creates `RescheduleRequest`
- `PATCH /reschedules/:id` — HOD/Admin approves or rejects; approval updates the meeting time/mode, sets meeting status `RESCHEDULED`, and notifies participants

**Sessions**

- `GET /sessions/my` — student: own sessions; mentor: sessions they conducted
- `POST /sessions` — mentor starts a session for an attended participant; body `meetingId`, `studentId`; rejects duplicates and non-attended participants
- `GET /sessions/:id` — participant or mentor; scoped
- `PATCH /sessions/:id` — mentor updates `mentorRemark`, `status`, `endedAt`; completing a session sets `COMPLETED`

**Dashboards**

- `GET /dashboard/student` — upcoming meeting, pending acknowledgement, attended/pending sessions, mentor details, recent remarks
- `GET /dashboard/mentor` — this week’s meetings, mentee count, attendance pending, completed sessions, missing remarks
- `GET /dashboard/hod` — department meeting completion, attendance rate, sessions completed, mentors with no sessions

**Notifications (in-app only)**

- `GET /notifications` — current user, paginated
- `PATCH /notifications/:id/read`
- `PATCH /notifications/read-all`
- Create notification rows on: meeting created (students), attendance marked, reschedule requested/decided, session completed. **No FCM, no email, no cron in this phase.**

### 2.4 Business rules

- Weekly meeting is a common **two-hour** slot; validate `scheduledEnd > scheduledStart`.
- A student may acknowledge only once per meeting; re-acknowledging before the meeting starts is allowed and overwrites.
- A mentor may mark attendance only for students actively allocated to them.
- A session can start only if the participant is `ATTENDED` and the meeting is today or earlier.
- One session per `[meetingId, studentId]`.
- Reschedule approval must keep the meeting within the same week unless the HOD explicitly overrides; record who decided and when.
- All timestamps stored in UTC; format as IST in the UI.
- Do not implement the 8:00–8:30 AM push reminder yet; only store the notification data.
- Mentor capacity remains `25`; the 20–25 vs 25–30 ambiguity stays flagged in the README.

### 2.5 Mobile UI

Replace the placeholder tabs with working screens. Keep React Native Paper, TanStack Query, React Hook Form + Zod and the existing API client/token refresh.

**Student**

- **Home**: next meeting card (day, time, mode, mentor), acknowledgement prompt, pending sessions count
- **Schedule**: week list; open a meeting; acknowledge `Available` or `Unavailable` with reason and note; see reschedule updates
- **Sessions**: attended, pending and completed sessions; session detail with mentor remark
- **Profile**: existing screen; keep logout working

**Mentor**

- **Home**: this week’s meetings, mentees needing acknowledgement follow-up, sessions missing remarks
- **Mentees**: active mentee list with attendance status for the selected meeting
- **Sessions**: start session, add remark, complete session; list completed and pending
- **Meeting detail**: mark attendance for all participants, request reschedule
- **Profile**: existing

Handle loading, empty, error and offline states. Pull-to-refresh. No AI, audio, recording or summary screens in this phase.

### 2.6 Admin portal UI

Add a protected **Meetings** section:

- List with filters: week, department (HOD fixed to own), status
- Create meeting dialog (HOD/Admin): department, date, 2-hour slot, mode
- Detail page: participants, availability, attendance, sessions, reschedule requests
- Approve/reject reschedule
- Overview cards updated with meeting completion and attendance

Use the existing shadcn/ui components and TanStack Query patterns. Do not redesign the shell.

### 2.7 Seed data

Extend the idempotent seed with:

- This week’s meeting for each department, participants, mixed availability
- Last week’s completed meeting with attendance and a few sessions with remarks
- One pending reschedule request
- In-app notifications for a student and a mentor

Keep the existing demo accounts and password `RecDemo@2025`. Seed must be safe to run twice.

---

## 3. Quality bar

- TypeScript strict; no `any` without justification
- DTO validation for every body/query
- Swagger annotations for every endpoint
- Unit tests for: attendance authorization, session uniqueness, reschedule approval, dashboard scoping
- Integration-style tests where practical; do not require an external network
- Audit log all writes and sensitive reads
- Never return another student’s data
- Keep modules small: `meetings`, `sessions`, `reschedules`, `dashboard`, `notifications`

---

## 4. Verification — run these before reporting done

```bash
source ~/Projects/rec-wellness-kickoff/env.sh
cd ~/Projects/rec-wellness-kickoff/rec-wellness

pnpm --filter @rec/api exec prisma migrate dev --name phase3_meetings_attendance
pnpm db:seed
pnpm db:seed          # twice: idempotency

pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Then start and verify manually:

```bash
pnpm --filter @rec/api dev          # :4000
pnpm --filter @rec/admin-web dev    # :3000
pnpm --filter @rec/mobile dev       # :8081
```

Acceptance checks:

1. HOD creates a meeting; all active mentees of that department appear as participants.
2. Student acknowledges available/unavailable with a reason; mentor sees it.
3. Mentor marks attendance; an unallocated mentor gets 403.
4. Mentor starts a session for an attended student; duplicate start is rejected.
5. Mentor adds a remark and completes the session; student sees it.
6. Student cannot read another student’s session or meeting.
7. Mentor requests a reschedule; HOD approves; meeting time changes and participants see it.
8. Dashboards show correct scoped counts for student, mentor and HOD.
9. Notifications list works; marking read works.
10. `pnpm lint`, `typecheck`, `test`, `build` all pass.
11. Seed runs twice without duplicates.
12. No audio, AI, transcription, summary or push-notification code was added.

---

## 5. Working agreement

- Do not rebuild the monorepo, rename packages, change the stack or touch Phase 4+ features.
- Do not modify `.env` secrets or commit real credentials.
- Work in focused commits:
  - `feat(db): phase 3 meeting and attendance fields`
  - `feat(api): meetings and availability`
  - `feat(api): sessions and attendance`
  - `feat(api): reschedules, dashboards, notifications`
  - `feat(mobile): student and mentor mentoring flow`
  - `feat(admin): meetings and reschedule approvals`
  - `test: phase 3 coverage`
- If a migration or scoping rule is ambiguous, stop and ask rather than guessing.
- Report at the end: files changed, migration name, test results, manual checks, demo flows and any open decisions.

Begin by restating the plan in five bullets, then execute.
