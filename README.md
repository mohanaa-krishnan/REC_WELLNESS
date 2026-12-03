# REC Student Wellness App

Institutional student mentoring and wellness platform for **Rajalakshmi Engineering College (REC)** — built as a TypeScript monorepo covering identity, strict role-based access control, mentor–mentee allocations, scheduled mentoring meetings, availability acknowledgements, attendance tracking, session logs, reschedule approvals, role dashboards, and in-app notifications.

**Current milestone:** **Phases 1–3 Complete** (Foundation, Identity & RBAC, Core Mentoring Flow, Expo Web preview, and unified UI design system).

---

## Features by Role

| Role | Client | What You Can Do Now |
|---|---|---|
| **Super Admin** | Admin Web (`:3000`) | Manage all departments, users, and mentor allocations; schedule/edit/cancel meetings for any department; approve/reject reschedules (with optional outside-week override); mark attendance; manage sessions; view institution-wide KPIs, notifications, and audit logs. |
| **HOD** | Admin Web (`:3000`) | Same operational controls scoped strictly to **own department**: manage department mentors/students and allocations; schedule meetings (auto-populates all active allocated students and flags unallocated counts); review/decide reschedule requests; track department attendance & completion KPIs. |
| **Faculty Mentor** | Mobile & Web (`:8081`) | View assigned mentees, upcoming meetings, and pending tasks; inspect mentee availability; mark attendance (`PRESENT`, `ABSENT`, `LATE`, `EXCUSED`); record and complete mentoring sessions with notes; submit reschedule requests; manage in-app notifications. |
| **Student (Mentee)** | Mobile & Web (`:8081`) | View next scheduled mentoring session, assigned mentor details, and attendance summary; one-tap **Confirm Available** (or mark unavailable with note); submit reschedule requests; browse personal mentoring session history; read in-app notifications. |
| **Counsellor** | Mobile & Web (`:8081`) | Authenticated cross-department read shell (profile, dashboard, and cases workspace ready for Phase 5 referral/escalation workflows). |

---

## Architecture

```text
   Student / Faculty Mentor / Counsellor           HOD / Super Admin
                     |                                     |
       Expo (React Native + Expo Web)           Next.js 14 Admin Portal
            (apps/mobile, :8081)                (apps/admin-web, :3000)
                     |                                     |
                     +------------------+------------------+
                                        | REST (/api/v1) + JWT
                                        v
                              NestJS REST API Server
                                (apps/api, :4000)
            +---------------------------+---------------------------+
            |                           |                           |
       Auth & RBAC               Core Mentoring                Audit & Events
   (JWT + Argon2id,         (Users, Depts, Allocations,       (Write Audit Logs,
   PermissionsGuard +        Meetings, Attendance, Sessions,   In-App Notifications)
   AccessPolicyService)      Reschedules, Dashboards)
            +---------------------------+---------------------------+
                                        |
                                 Prisma ORM / SQL
                                        v
                              PostgreSQL 16+ (:5432)

                   Redis 7 (:6379) <---> BullMQ Worker (apps/worker)
```

### Tech Stack

| Layer | Technology |
|---|---|
| **Monorepo & Tooling** | pnpm 9.15 workspaces, Turborepo, TypeScript 5.6, ESLint, Prettier |
| **Backend API** | NestJS 10, Prisma ORM, PostgreSQL 16+, Argon2id password hashing, JWT + rotating refresh tokens, Swagger/OpenAPI |
| **Background Worker** | BullMQ + Redis 7 (`apps/worker` skeleton ready for Phase 4+ async jobs) |
| **Admin Portal** | Next.js 14 (App Router), React 18, Tailwind CSS, Lucide icons |
| **Mobile & Web App** | Expo SDK 52, Expo Router, React Native Paper, `react-native-web` |
| **Shared Packages** | `@rec/shared-types` (enums, RBAC map, DTOs), `@rec/validation` (Zod schemas), `@rec/config` |

---

## Repository Layout

```text
rec-wellness/
  apps/
    api/                # @rec/api       - NestJS REST API, Prisma schema/migrations/seed, Jest specs
    admin-web/          # @rec/admin-web - Next.js App Router portal (HOD & Super Admin)
    mobile/             # @rec/mobile    - Expo mobile & web app (Student, Mentor, Counsellor)
    worker/             # @rec/worker    - BullMQ background worker skeleton
  packages/
    shared-types/       # @rec/shared-types - Domain enums, constants, RBAC permission map, DTO types
    validation/         # @rec/validation   - Shared Zod validation schemas
    config/             # @rec/config       - Shared ESLint, Prettier, and TS configs
  infrastructure/
    docker/             # Production Dockerfiles and compose override example
  docs/
    product-spec.md           # Product requirements specification
    tech-stack-guide.md       # Architecture & technology decisions
    SECURITY.md               # Security baseline & future privacy/consent controls
    RUN_ON_OTHER_MACHINE.md   # Native (non-Docker) setup & verification checklist
    DEPLOYMENT_AND_TEAM.md    # Deployment topology & team workflow guide
    HOW_WE_BUILD.md           # Engineering workflow & phase execution guide
    PHASE_3_PROMPT.md         # Phase 3 core mentoring flow specification
  DESIGN.md             # Unified Warm Institutional UI design system & tokens
  CONTRIBUTING.md       # Contribution and commit guidelines
  docker-compose.yml    # Local PostgreSQL + Redis services
  package.json
  pnpm-workspace.yaml
  turbo.json
```

---

## Quick Start

### Prerequisites

- **Node.js 22 LTS** (`.nvmrc` pinned; `>=20` supported)
- **pnpm 9.15+** (`corepack enable && corepack prepare pnpm@9.15.0 --activate`)
- **Docker + Docker Compose** (or native PostgreSQL 16+ on `:5432` and Redis 7+ on `:6379`)

### Setup & Run

```bash
# 1. Clone and install dependencies
git clone https://github.com/mohanaa-krishnan/REC_WELLNESS.git
cd REC_WELLNESS
pnpm install

# 2. Create local environment files (never commit .env files)
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
cp apps/admin-web/.env.example apps/admin-web/.env.local
cp apps/mobile/.env.example apps/mobile/.env

# 3. Start PostgreSQL and Redis
docker compose up -d

# 4. Generate Prisma client, apply migrations, and seed demo data
pnpm db:generate
pnpm db:deploy
pnpm db:seed

# 5. Start all apps in watch mode
pnpm dev
```

> Using native PostgreSQL/Redis instead of Docker? See [`docs/RUN_ON_OTHER_MACHINE.md`](docs/RUN_ON_OTHER_MACHINE.md).

### Local Endpoints

| Service | URL |
|---|---|
| **API Base** | `http://localhost:4000/api/v1` |
| **Health Check** | `http://localhost:4000/api/v1/health` |
| **Swagger / OpenAPI** | `http://localhost:4000/api/docs` |
| **Admin Portal (HOD / Super Admin)** | `http://localhost:3000` |
| **Mobile / Expo Web (Student / Mentor / Counsellor)** | `http://localhost:8081` |

---

## Seeded Demo Accounts

Running `pnpm db:seed` is idempotent (safe to run repeatedly without creating duplicates). All demo accounts share the password **`RecDemo@2025`** (override with `SEED_DEMO_PASSWORD`).

| Role | Email | Scope | Client |
|---|---|---|---|
| `SUPER_ADMIN` | `admin@rec.edu.in` | All departments | Admin Web (`:3000`) |
| `HOD` | `hod.cse@rec.edu.in` | CSE department only | Admin Web (`:3000`) |
| `HOD` | `hod.ece@rec.edu.in` | ECE department only | Admin Web (`:3000`) |
| `FACULTY_MENTOR` | `mentor1.cse@rec.edu.in`, `mentor2.cse@rec.edu.in` | Assigned CSE mentees | Mobile / Web (`:8081`) |
| `FACULTY_MENTOR` | `mentor1.ece@rec.edu.in`, `mentor2.ece@rec.edu.in` | Assigned ECE mentees | Mobile / Web (`:8081`) |
| `COUNSELLOR` | `counsellor@rec.edu.in` | Cross-department | Mobile / Web (`:8081`) |
| `STUDENT` | `student1.cse@rec.edu.in` .. `student4.cse@rec.edu.in` | Own profile & mentor | Mobile / Web (`:8081`) |
| `STUDENT` | `student1.ece@rec.edu.in` .. `student4.ece@rec.edu.in` | Own profile & mentor | Mobile / Web (`:8081`) |

---

## API Overview (`/api/v1`)

| Domain | Endpoints |
|---|---|
| **Auth** | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| **Users** | `GET /users`, `GET /users/:id`, `POST /users`, `PATCH /users/:id` |
| **Departments** | `GET /departments`, `GET /departments/:id`, `POST /departments` |
| **Allocations** | `GET /allocations`, `POST /allocations`, `PATCH /allocations/:id` |
| **Meetings & Attendance** | `GET /meetings`, `GET /meetings/my`, `GET /meetings/:id`, `POST /meetings`, `PATCH /meetings/:id`, `POST /meetings/:id/acknowledge`, `POST /meetings/:id/attendance` |
| **Mentoring Sessions** | `GET /sessions/my`, `GET /sessions/:id`, `POST /sessions`, `PATCH /sessions/:id` |
| **Reschedules** | `POST /meetings/:id/reschedule`, `PATCH /reschedules/:id` |
| **Dashboards** | `GET /dashboard/student`, `GET /dashboard/mentor`, `GET /dashboard/hod` |
| **Notifications** | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| **Audit & Health** | `GET /audit-logs`, `GET /health` |

---

## RBAC & Security Model

Authorization uses a two-layer server-enforced design:
1. **Capability check:** Typed in-code permission map (`packages/shared-types/src/permissions.ts`) enforced via `PermissionsGuard`.
2. **Resource scoping:** Department, mentor–mentee allocation, and self-ownership checks enforced in `apps/api/src/rbac/access-policy.service.ts` and `allocation-scope.ts`.

| Role | Users & Depts | Allocations | Meetings & Attendance | Sessions | Reschedules | Audit Logs |
|---|---|---|---|---|---|---|
| `SUPER_ADMIN` | Full CRUD (all depts) | Manage (all depts) | Create/manage/mark (all depts) | Manage (all depts) | Request & decide (all) | Read |
| `HOD` | Manage own dept users; read own dept | Manage (own dept) | Create/manage/mark (own dept) | Manage (own dept) | Request & decide (own dept) | `403` |
| `FACULTY_MENTOR` | Read self, active mentees, own dept | Own allocations | Read own meetings; mark mentees' attendance | Create/update for active mentees | Request (own mentees' meetings) | `403` |
| `STUDENT` | Read self & active mentor | Own allocation | Read own meetings; acknowledge availability | Read own sessions | Request (own meetings) | `403` |
| `COUNSELLOR` | Read students/mentors & depts | `403` | `403` | `403` | `403` | `403` |

### Key Domain & Security Controls
- **Transactional meeting creation:** `POST /meetings` creates participant rows for every `ACTIVE` student with an `ACTIVE` `MentorAllocation` in the target department, returning `unallocatedStudentCount` so unallocated students are never silently dropped.
- **Single pending reschedule rule:** Only one `PENDING` `RescheduleRequest` may exist per meeting (`409 Conflict` on duplicates). Decisions record `decidedById`, `decidedAt`, and `decidedNote`, and enforce the same-week constraint unless explicitly overridden via `allowOutsideWeek` by HOD/Admin.
- **Separate availability & attendance states:** `AvailabilityStatus` and `AttendanceStatus` are tracked independently without overloading participant status.
- **Audit logging & in-app notifications:** All mutating actions write structured audit log entries and emit targeted in-app notification rows (meeting created, attendance marked, reschedule requested/decided, session completed).
- **Timezone:** Meeting schedules and timestamps are formatted in IST (`Asia/Kolkata`).

See [`docs/SECURITY.md`](docs/SECURITY.md) for the complete security baseline.

---

## Design System

Both the Next.js Admin Portal and the Expo Mobile/Web app share a unified **Warm Institutional Daylight** visual language documented in [`DESIGN.md`](DESIGN.md):
- **Palette:** Warm Alabaster canvas (`#F8F7F4`), Crisp White surface (`#FFFFFF`), Deep Academic Teal primary (`#0F5C5B`), and semantic status pills.
- **Typography:** `Inter` with tabular numerals for metrics, dates, and rosters.
- **Resilience:** All screens support loading, empty, error, offline, and pull-to-refresh states.

---

## Workspace Commands

| Command | Description |
|---|---|
| `pnpm dev` | Run API, Admin Web, Mobile/Expo Web, and Worker in watch mode |
| `pnpm build` | Build all packages and apps (use `NODE_OPTIONS=--max-old-space-size=3072 pnpm build` on low-RAM hosts) |
| `pnpm lint` | Run ESLint across all workspaces |
| `pnpm typecheck` | Run `tsc --noEmit` across all workspaces |
| `pnpm test` | Run Jest unit test suites (`apps/api` and `apps/worker`) |
| `pnpm format` / `pnpm format:check` | Format or verify formatting with Prettier |
| `pnpm db:generate` | Generate Prisma client |
| `pnpm db:migrate` | Run `prisma migrate dev` (interactive development migrations) |
| `pnpm db:deploy` | Apply existing Prisma migrations (`prisma migrate deploy`) |
| `pnpm db:seed` | Seed idempotent demo dataset |
| `pnpm db:studio` | Launch Prisma Studio |
| `pnpm infra:up` / `pnpm infra:down` | Start or stop local Docker Postgres + Redis |

---

## Environment Variables

Each package includes a `.env.example` template. Never commit real `.env` files.

| Template | Key Variables |
|---|---|
| `.env.example` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `REDIS_PORT` |
| `apps/api/.env.example` | `PORT`, `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET` (>=32 chars), `JWT_ACCESS_TTL`, `REFRESH_TOKEN_TTL_DAYS`, `CORS_ORIGINS`, `LOGIN_RATE_LIMIT`, `SEED_DEMO_PASSWORD` |
| `apps/worker/.env.example` | `REDIS_URL`, `WORKER_CONCURRENCY`, `ENQUEUE_SAMPLE_JOB` |
| `apps/admin-web/.env.example` | `NEXT_PUBLIC_API_URL` (`http://localhost:4000/api/v1`) |
| `apps/mobile/.env.example` | `EXPO_PUBLIC_API_URL` (`http://localhost:4000/api/v1`, or LAN IP for physical devices) |

---

## Project Roadmap

- [x] **Phase 1 — Foundation:** Monorepo setup, PostgreSQL/Prisma schema, Redis/BullMQ worker skeleton, CI workflow.
- [x] **Phase 2 — Identity & RBAC:** Argon2id auth, rotating refresh tokens, 5-role permission matrix, users, departments, mentor allocations, audit trail.
- [x] **Phase 3 — Core Mentoring Flow & UI Polish:** Department meetings, availability acknowledgements, attendance marking, mentoring sessions, reschedule approvals, role dashboards, in-app notifications, Expo Web preview, and unified institutional UI (`DESIGN.md`).
- [ ] **Phase 4 — Voice Recording & AI Summaries:** Consent-gated session recording, transcription, AI-assisted summaries, and student agreement feedback.
- [ ] **Phase 5 — Counsellor & Escalation Workflows:** Confidential counselling referrals, disagreement threshold escalations (HOD / Dean – Student Affairs), and case management.
- [ ] **Phase 6 — Production Hardening & Delivery Channels:** Push/email reminders, retention policies, observability, and deployment rollout.

---

## Documentation

- [`DESIGN.md`](DESIGN.md) — UI design system, color tokens, typography, and component patterns
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — Branching, commit conventions, and PR checklist
- [`docs/SECURITY.md`](docs/SECURITY.md) — Security baseline, RBAC boundaries, and privacy controls
- [`docs/RUN_ON_OTHER_MACHINE.md`](docs/RUN_ON_OTHER_MACHINE.md) — Non-Docker local setup and verification guide
- [`docs/DEPLOYMENT_AND_TEAM.md`](docs/DEPLOYMENT_AND_TEAM.md) — Deployment notes and team workflow
- [`docs/product-spec.md`](docs/product-spec.md) & [`docs/tech-stack-guide.md`](docs/tech-stack-guide.md) — Product & architecture references
