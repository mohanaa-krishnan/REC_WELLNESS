# Running & Verifying on a Development Laptop

This repository was authored in **code-only mode** (no packages installed, no lockfile generated, no migrations or services run). Use this checklist on a development machine with **Node.js 22 LTS**, **pnpm 9+**, and **PostgreSQL 16 + Redis 7** (via Docker or native services) to complete the deferred runtime verification (Section 12b).

---

## 1. Prerequisites

- **Node.js 22 LTS** (recommended; avoid Node 26 for Expo/Nest native dependencies).
- **pnpm 9.15+**:
  ```bash
  corepack enable
  corepack prepare pnpm@9.15.0 --activate
  # Or: npm install -g pnpm@9.15.0
  ```
- **PostgreSQL 16** and **Redis 7** — either via **Docker + Docker Compose** or installed natively.

---

## 2. Clone & Install

```bash
cd rec-wellness
pnpm install
```

Commit the generated `pnpm-lock.yaml` right after the first successful install so CI and teammates get deterministic builds.

---

## 3. Configure Environment Files

Copy every `.env.example` to its local counterpart:

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
cp apps/admin-web/.env.example apps/admin-web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
```

Generate a real local `JWT_ACCESS_SECRET` (>= 32 chars) and put it into `apps/api/.env`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

For physical-phone Expo testing, edit `apps/mobile/.env` and replace `localhost` with your laptop's LAN IP (for example `http://192.168.1.20:4000/api/v1`).

---

## 4. Start PostgreSQL 16 & Redis 7

### Option A — Docker Compose (recommended on a normal laptop)

```bash
docker compose up -d
docker compose ps
```

Wait until both `rec-wellness-postgres` and `rec-wellness-redis` report `(healthy)`.

### Option B — Native services (low-RAM Linux / macOS)

Start Postgres 16 on port `5432` and Redis 7 on port `6379`, then create the database/role matching `apps/api/.env`:

```sql
CREATE USER rec WITH PASSWORD 'rec_dev_password';
CREATE DATABASE rec_wellness OWNER rec;
```

---

## 5. Prisma Generate, Initial Migration & Seed

Because no migrations were generated offline, create the initial migration on this machine:

```bash
pnpm db:generate
pnpm --filter @rec/api exec prisma migrate dev --name init
```

Seed demo data (run twice to verify idempotency):

```bash
pnpm db:seed
pnpm db:seed
```

Expected output: both runs succeed without duplicate errors and print the credentials table (all accounts use `RecDemo@2025` unless overridden via `SEED_DEMO_PASSWORD`).

---

## 6. Static Quality Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

All four commands should exit `0`.

---

## 7. Run All Apps (`pnpm dev`)

Start API (`:4000`), Admin Web (`:3000`), Worker, and Expo Mobile together:

```bash
pnpm dev
```

Or run them in separate terminals if you prefer cleaner logs:

```bash
pnpm --filter @rec/api dev
pnpm --filter @rec/worker dev
pnpm --filter @rec/admin-web dev
pnpm --filter @rec/mobile dev
```

---

## 8. Runtime Acceptance Checklist (Section 12b)

### 8.1 Health & Swagger
- `GET http://localhost:4000/api/v1/health` returns `200` with `{"status":"ok","database":"up",...}`:
  ```bash
  curl -i http://localhost:4000/api/v1/health
  ```
- Open `http://localhost:4000/api/docs` in a browser and confirm Swagger UI loads with `auth`, `users`, `departments`, `allocations`, `audit-logs`, and `health` groups.

### 8.2 Login, Wrong Password & Refresh Rotation
Test login for each seeded role (`admin@rec.edu.in`, `hod.cse@rec.edu.in`, `mentor1.cse@rec.edu.in`, `counsellor@rec.edu.in`, `student1.cse@rec.edu.in`) with password `RecDemo@2025`:

```bash
# 1. Valid login -> 200 with accessToken, refreshToken, user
curl -s -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student1.cse@rec.edu.in","password":"RecDemo@2025"}' | jq .

# 2. Wrong password -> 401
curl -i -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"student1.cse@rec.edu.in","password":"WrongPassword1"}'

# 3. Refresh rotation -> 200 with new refreshToken; replaying the old refreshToken -> 401
REFRESH="<paste refreshToken from step 1>"
curl -s -X POST http://localhost:4000/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}" | jq .

# Replay old token -> 401 (and revokes all tokens for that user)
curl -i -X POST http://localhost:4000/api/v1/auth/refresh \
  -H "Content-Type: application/json" \
  -d "{\"refreshToken\":\"$REFRESH\"}"
```

### 8.3 RBAC Negative Checks
1. **Student reading another student -> 403:**
   - Sign in as `admin@rec.edu.in` and fetch `GET /api/v1/users?role=STUDENT` to note `student2.cse@rec.edu.in`'s UUID.
   - Sign in as `student1.cse@rec.edu.in` and call `GET /api/v1/users/<student2-id>` -> expect `403 Forbidden`.
   - Call `GET /api/v1/users/<own-id>` -> expect `200 OK`.
2. **HOD reading another department's users -> 403 / scoped:**
   - Sign in as `hod.cse@rec.edu.in`.
   - Call `GET /api/v1/users` -> only CSE users are returned (even if `?departmentId=<ece-id>` is passed).
   - Call `GET /api/v1/users/<student1-ece-id>` -> expect `403 Forbidden`.
   - Call `GET /api/v1/audit-logs` -> expect `403 Forbidden` (SUPER_ADMIN only).

### 8.4 Worker Skeleton
- In the worker terminal (with `ENQUEUE_SAMPLE_JOB=true`), confirm you see:
  - `[worker] enqueued one sample job`
  - `[noop] processing job ...`
  - `[noop] job ... done`
- Press `Ctrl+C` and confirm `[worker] SIGINT received, shutting down gracefully...` followed by `[worker] shutdown complete`.

### 8.5 Admin Web (`http://localhost:3000`)
- Sign in as `admin@rec.edu.in` / `RecDemo@2025`:
  - Overview displays seeded counts (16 users, 8 students, 4 mentors, 2 departments, 8 active allocations).
  - Users, Departments, and Allocations tables render seeded records with filters & pagination.
  - Creating a department or allocation updates the table.
- Log out and sign in as `hod.cse@rec.edu.in` / `RecDemo@2025`:
  - Top bar shows CSE department scope; only CSE users, CSE department, and CSE allocations are visible; "Add Department" is hidden.
- Try signing in with `student1.cse@rec.edu.in` -> rejected with a clear message.

### 8.6 Mobile App (`apps/mobile`)
- Scan the Expo QR code with Expo Go (or press `a` / `i` for emulator/simulator).
- Log in with:
  - `student1.cse@rec.edu.in` -> lands on Student tabs (`Home`, `Schedule`, `Sessions`, `Summary`, `Profile`).
  - `mentor1.cse@rec.edu.in` -> lands on Mentor tabs (`Home`, `Mentees`, `Sessions`, `Profile`).
  - `counsellor@rec.edu.in` -> lands on Counsellor tabs (`Home`, `Cases`, `Profile`).
- On `Profile`, confirm `GET /auth/me` displays user details and `Log out` returns to `/login`.

---

## 9. Notes on Versions & Implementation Assumptions

If `pnpm install` or `expo start` surfaces a minor compatibility adjustment, check these pinned versions first:

1. **Expo SDK 52 (`~52.0.23`):** All `expo-*` packages and `react-native` (`0.76.5`) are pinned to the Expo SDK 52 release matrix. If Expo Doctor suggests minor patch bumps, run `pnpm --filter @rec/mobile exec npx expo install --check`.
2. **Next.js `14.2.21` + React `18.3.1`:** Chosen so `@rec/admin-web` and `@rec/mobile` share React 18 across the hoisted pnpm workspace, avoiding React 19 peer dependency conflicts with React Native 0.76 and Recharts 2.x.
3. **ESLint `8.57.1` + `@typescript-eslint/*` `8.18.1`:** Uses the classic `.eslintrc.cjs` preset format shared from `@rec/config`. If ESLint reports a plugin resolution issue inside a workspace package, verify `.npmrc` has `node-linker=hoisted`.
4. **Prisma `5.22.0`:** Uses standard `prisma-client-js` generator with `postinstall: prisma generate`.
5. **Schema design notes:**
   - Added `RescheduleStatus` (`PENDING | APPROVED | REJECTED`) and `RemarkVisibility` (`MENTOR_ONLY | STUDENT_VISIBLE`) enums so `RescheduleRequest.status` and `MentorRemark.visibility` are strongly typed instead of free-form strings.
   - Added a nullable unique `activeKey` column (`${studentId}:${academicYear}` when active, `NULL` when ended) on `MentorAllocation` to enforce the rule *"one active allocation per student per academic year"* natively in PostgreSQL without needing a custom raw SQL partial index migration.
6. **Admin Web `next.config.mjs`:** Uses `transpilePackages: ['@rec/shared-types', '@rec/validation']` for smooth monorepo builds alongside Turborepo's `^build` ordering.
