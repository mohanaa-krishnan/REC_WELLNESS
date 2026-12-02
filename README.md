# REC Student Wellness App

Foundation monorepo (Phase 1: Foundation + Phase 2: Identity & Roles) for the **Rajalakshmi Engineering College (REC) Student Wellness App**.

> **Scope notice:** This base covers authentication, server-enforced RBAC, core domain schema, users, departments, mentor allocations, client shells (Expo mobile + Next.js admin), and the BullMQ worker skeleton. Meeting workflows, audio recording, AI transcription/summaries, escalations, and notifications are intentionally deferred to Phases 3–6 (their database schema placeholders are already in place).

---

## Architecture

```text
   Student / Faculty Mentor / Counsellor        HOD / Super Admin
                     |                                  |
            React Native + Expo                 Next.js Admin Portal
           (apps/mobile, :8081)               (apps/admin-web, :3000)
                     |                                  |
                     +---------------+------------------+
                                     | REST (/api/v1) + JWT
                                     v
                           NestJS REST API Server
                             (apps/api, :4000)
                   +-----------------+------------------+
                   |                 |                  |
              Auth & RBAC      Core Modules         Audit Logs
             (JWT + Argon2)  (Users, Depts,      (Interceptor)
                              Allocations)
                   +-----------------+------------------+
                                     |
                              Prisma ORM / SQL
                                     v
                              PostgreSQL 16 (:5432)

                   Redis 7 (:6379) <---> BullMQ Worker (apps/worker)
                                         (noop skeleton in Phase 1-2)
```

---

## Repository Layout

```text
rec-wellness/
  apps/
    mobile/          # @rec/mobile    - Expo + Expo Router + React Native Paper
    admin-web/       # @rec/admin-web - Next.js App Router + Tailwind + shadcn/ui
    api/             # @rec/api       - NestJS REST API + Prisma + Swagger
    worker/          # @rec/worker    - BullMQ background worker skeleton
  packages/
    shared-types/    # @rec/shared-types - Domain enums, constants, RBAC map, API DTOs
    validation/      # @rec/validation   - Shared Zod schemas
    config/          # @rec/config       - Shared ESLint, Prettier & TS configs
  infrastructure/
    docker/          # Production Dockerfiles & compose override example
  docs/
    product-spec.md           # Source product requirements (Draft 2.0)
    tech-stack-guide.md       # Source technology & architecture guide
    SECURITY.md               # Security baseline & future privacy/consent controls
    RUN_ON_OTHER_MACHINE.md   # Full install, migrate, seed & runtime verification guide
  .github/workflows/ci.yml
  docker-compose.yml
  package.json
  pnpm-workspace.yaml
  turbo.json
```

---

## Prerequisites

- **Node.js 22 LTS**
- **pnpm 9.15+** (`corepack enable && corepack prepare pnpm@9.15.0 --activate`)
- **Docker + Docker Compose** (or native PostgreSQL 16 + Redis 7)
- **Expo Go** on a phone (or Android Studio / Xcode simulator) to test the mobile shell

---

## Quick Start (< 10 Minutes)

```bash
# 1. Install dependencies
pnpm install

# 2. Create local environment files
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
cp apps/admin-web/.env.example apps/admin-web/.env.local
cp apps/mobile/.env.example apps/mobile/.env

# 3. Start PostgreSQL 16 and Redis 7
docker compose up -d

# 4. Generate Prisma client, apply schema migration, and seed demo data
pnpm db:generate
pnpm db:migrate
pnpm db:seed

# 5. Start API, Admin Web, Worker, and Mobile
pnpm dev
```

Endpoints once running:
- **API base:** `http://localhost:4000/api/v1`
- **Health check:** `http://localhost:4000/api/v1/health`
- **Swagger UI:** `http://localhost:4000/api/docs`
- **Admin Web:** `http://localhost:3000`

See [`docs/RUN_ON_OTHER_MACHINE.md`](docs/RUN_ON_OTHER_MACHINE.md) for native (non-Docker) setup and the full runtime verification checklist.

---

## Root Commands

| Command | Description |
|---|---|
| `pnpm dev` | Run API, admin web, mobile, and worker in watch mode via Turborepo |
| `pnpm build` | Build shared packages, API, worker, and admin web |
| `pnpm lint` | Run ESLint across all workspaces |
| `pnpm typecheck` | Run `tsc --noEmit` across all workspaces |
| `pnpm test` | Run unit tests (Jest) across API and worker |
| `pnpm format` | Format repository files with Prettier |
| `pnpm db:generate` | Generate Prisma client |
| `pnpm db:migrate` | Run `prisma migrate dev` against PostgreSQL |
| `pnpm db:seed` | Run idempotent demo seed and print credentials |
| `pnpm db:studio` | Open Prisma Studio |

---

## Environment Variables

Each app ships with a complete `.env.example`. Never commit real `.env` files.

| File | Key variables |
|---|---|
| `.env.example` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `REDIS_PORT` |
| `apps/api/.env.example` | `PORT`, `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET` (>=32 chars), `JWT_ACCESS_TTL` (`15m`), `REFRESH_TOKEN_TTL_DAYS` (`7`), `CORS_ORIGINS`, `LOGIN_RATE_LIMIT`, `SEED_DEMO_PASSWORD` |
| `apps/worker/.env.example` | `REDIS_URL`, `WORKER_CONCURRENCY`, `ENQUEUE_SAMPLE_JOB` |
| `apps/admin-web/.env.example` | `NEXT_PUBLIC_API_URL` (`http://localhost:4000/api/v1`) |
| `apps/mobile/.env.example` | `EXPO_PUBLIC_API_URL` (use LAN IP for a physical phone) |

---

## Demo Credentials (Seeded)

All seeded accounts share the demo password `RecDemo@2025` (configurable via `SEED_DEMO_PASSWORD`).

| Role | Email | Scope / Client |
|---|---|---|
| `SUPER_ADMIN` | `admin@rec.edu.in` | All departments — Admin Web |
| `HOD` | `hod.cse@rec.edu.in` | CSE department only — Admin Web |
| `HOD` | `hod.ece@rec.edu.in` | ECE department only — Admin Web |
| `FACULTY_MENTOR` | `mentor1.cse@rec.edu.in`, `mentor2.cse@rec.edu.in` | Assigned CSE mentees — Mobile |
| `FACULTY_MENTOR` | `mentor1.ece@rec.edu.in`, `mentor2.ece@rec.edu.in` | Assigned ECE mentees — Mobile |
| `COUNSELLOR` | `counsellor@rec.edu.in` | Cross-department students/mentors — Mobile |
| `STUDENT` | `student1.cse@rec.edu.in` .. `student4.cse@rec.edu.in` | Own profile/mentor — Mobile |
| `STUDENT` | `student1.ece@rec.edu.in` .. `student4.ece@rec.edu.in` | Own profile/mentor — Mobile |

---

## RBAC Permission Model

Permissions are defined in a typed in-code map (`packages/shared-types/src/permissions.ts`) enforced by `PermissionsGuard`, paired with resource-level checks in `apps/api/src/rbac/access-policy.service.ts` and `allocation-scope.ts`:

| Role | Users | Departments | Allocations | Audit Logs |
|---|---|---|---|---|
| `SUPER_ADMIN` | Full CRUD (all depts) | List, detail, create | List, create, reassign/end (all depts) | Paginated read |
| `HOD` | List, read, create/update mentors & students (**own dept only**) | Own dept only | List, create, reassign/end (**own dept only**) | Denied (`403`) |
| `FACULTY_MENTOR` | Read self, actively allocated students, same-dept mentors | Own dept only | Own allocations | Denied (`403`) |
| `COUNSELLOR` | Read self + students & mentors across all depts | All depts | Denied (`403`) | Denied (`403`) |
| `STUDENT` | Read self + own active mentor only | Denied (`403`) | Own allocations | Denied (`403`) |

---

## Known Decisions & Open Questions

### Decisions Made in the Base Build
- **In-code typed permission map** (`@rec/shared-types`) + server-side resource policy (`AccessPolicyService`), avoiding an over-engineered ABAC system.
- **Unique active allocation constraint** enforced via `MentorAllocation.activeKey` (`${studentId}:${academicYear}` while active, `NULL` once ended).
- **Added typed enums** `RescheduleStatus` (`PENDING | APPROVED | REJECTED`) and `RemarkVisibility` (`MENTOR_ONLY | STUDENT_VISIBLE`) to avoid untyped string columns.
- **Shared React 18.3.1** across Next.js 14.2 (`admin-web`) and Expo SDK 52 (`mobile`) to keep the hoisted pnpm workspace conflict-free.

### Open Questions to Confirm with REC Before Phases 3–6
1. **Mentor capacity ambiguity (20–25 vs 25–30):** `docs/product-spec.md` states *"25 to 30 Students"* in the overview and *"20 to 25 mentees"* under Faculty Mentor visibility. `DEFAULT_MENTOR_CAPACITY` is currently set to `25` in `packages/shared-types/src/constants.ts`; confirm one institutional rule (or per-department override).
2. **Disagreement escalation window:** Confirm whether the 3-consecutive (HOD) and 6-total (Dean – Student Affairs) `"Completely Disagree"` thresholds count per student per semester or across all sessions, and how counts reset after review.
3. **Counselling case visibility:** Confirm exactly which fields HODs and Super Admins may see versus Counsellor-only confidential notes.
4. **Recording consent & opt-out:** Confirm how student consent is captured and the fallback workflow if a student declines voice recording.
5. **Retention, data residency & AI vendor:** Approve audio/transcript/summary/audit retention windows, hosting region (e.g. AWS Mumbai `ap-south-1`), and candidate STT/LLM evaluation criteria before Phase 4.
6. **Emergency escalation protocol:** Document named roles, direct phone/contact escalation, and out-of-hours procedures for immediate-risk disclosures.
