# Deployment & Team Guide

Status: **Phase 1–2 base** (auth, RBAC, users, departments, allocations, client shells).
Meetings, attendance, voice notes, AI summaries, escalations and notifications are **not built yet** — do not promise them in a live pilot.

---

## 1. Three one-time tasks before a team or a server uses this repo

These could not be done in code-only mode because they need a package install and a database.

1. **Generate and commit the lockfile**
   ```bash
   corepack enable && corepack prepare pnpm@9.15.0 --activate
   pnpm install
   git add pnpm-lock.yaml && git commit -m "chore: add pnpm lockfile"
   ```
   Every Dockerfile and CI job expects it. Without it, builds resolve different versions over time.

2. **Generate and commit the initial migration**
   ```bash
   pnpm db:generate
   pnpm --filter @rec/api exec prisma migrate dev --name init
   git add apps/api/prisma/migrations && git commit -m "feat(db): initial migration"
   ```
   Production must use `prisma migrate deploy`, never `migrate dev`.

3. **Prove CI is green once**
   Push the repo to GitHub and let `.github/workflows/ci.yml` run. Fix anything it reports before inviting teammates.

Also committed: `.nvmrc` pins Node 22.

---

## 2. Team onboarding (what each member does)

### Prerequisites

- Node 22 (`nvm use` reads `.nvmrc`)
- pnpm 9.15 (`corepack enable`)
- Git
- Docker + Compose **or** native PostgreSQL 16 + Redis 7
- Expo Go on a phone for mobile work

### Steps

```bash
git clone <private-repo-url> rec-wellness
cd rec-wellness
nvm use                     # Node 22
corepack enable
pnpm install
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
cp apps/admin-web/.env.example apps/admin-web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
# put a real JWT_ACCESS_SECRET (>= 32 chars) in apps/api/.env
docker compose up -d        # or start native postgres + redis
pnpm db:migrate
pnpm db:seed                # demo data only
pnpm dev
```

### Rules

- **Never commit `.env` files or secrets.** Use the `.env.example` files as the contract and a shared password manager for real values.
- **Never use real student data locally.** Seed data is synthetic.
- Work on branches, open pull requests, require CI to pass.
- Protect `main`: no direct pushes, at least one review.
- Each developer runs their **own local database**. Do not share a database with real data; a shared **staging** database is for synthetic data only.
- Migrations are code: review them, commit them, never edit an applied migration.

---

## 3. Environments

| Environment | Database | Data | Purpose |
|---|---|---|---|
| Local | Docker/native Postgres | Synthetic seed | Development |
| Staging | Managed Postgres | Synthetic | Demos, QA, UAT |
| Production | Managed Postgres + backups | Real (approved) | Live pilot |

Use separate secrets per environment. Production secrets belong in AWS Secrets Manager (or the platform's secret store), never in Git or CI logs.

---

## 4. Hosting options

### Option A — Fast pilot (lowest effort)

| Piece | Service |
|---|---|
| API + worker | Render / Railway / Fly.io (Docker) |
| Postgres | Render / Neon / Supabase (managed, backups) |
| Redis | Upstash / Render Redis |
| Admin web | Vercel (or same platform) |
| Mobile | Expo EAS Build → internal testing / TestFlight / Play internal track |

Good for a college demo or a small pilot. Check data-residency terms before storing real student data.

### Option B — College-target AWS (recommended for production)

| Piece | AWS service |
|---|---|
| API + worker containers | ECS Fargate |
| Images | ECR |
| Database | RDS for PostgreSQL (Multi-AZ, encrypted, automated backups) |
| Queue | ElastiCache for Redis |
| Audio / documents (later) | Private S3 bucket, no public access |
| Secrets | Secrets Manager |
| Load balancer + TLS | ALB + ACM |
| Admin web | ECS/Amplify/CloudFront (or Vercel) |
| Logs / alarms | CloudWatch |
| Region | `ap-south-1` (Mumbai) — confirm before storing real data |

### Option C — Single VPS (cheapest, least resilient)

One small VPS running Docker Compose behind Caddy/Nginx with TLS, plus a managed Postgres with backups. Fine for staging; not ideal for production without a backup/restore plan.

### Recommendation

- **Staging now:** Option A or C.
- **Production:** Option B after institutional sign-off on hosting, privacy and retention.

---

## 5. Deploying the containers

Build from the repository root (paths matter):

```bash
docker build -f infrastructure/docker/Dockerfile.api       -t rec-api:$(git rev-parse --short HEAD) .
docker build -f infrastructure/docker/Dockerfile.worker    -t rec-worker:$(git rev-parse --short HEAD) .
docker build -f infrastructure/docker/Dockerfile.admin-web \
  --build-arg NEXT_PUBLIC_API_URL=https://api.example.edu/api/v1 \
  -t rec-admin:$(git rev-parse --short HEAD) .
```

Notes:

- `NEXT_PUBLIC_API_URL` is **baked in at build time**. Rebuild the admin image when the API URL changes.
- API and worker use the same codebase patterns; worker runs `apps/worker/dist/index.js`.
- Run migrations as a release step **before** starting new API tasks:
  ```bash
  pnpm --filter @rec/api exec prisma migrate deploy
  ```
- Required API environment: `DATABASE_URL`, `JWT_ACCESS_SECRET` (32+ chars), `CORS_ORIGINS` (exact admin origin), `PORT`.
- Worker environment: `REDIS_URL`.
- Set `NODE_ENV=production`. Seeding refuses to run in production unless `ALLOW_SEED=true`.

---

## 6. Mobile release

The mobile app is not "deployed" like a website.

1. Set `EXPO_PUBLIC_API_URL` to the public HTTPS API URL.
2. Build with **Expo EAS Build**.
3. Distribute via internal testing, TestFlight, or Play internal track first.
4. Only then promote to stores.

Expo Go is for development only.

---

## 7. Production checklist

- [ ] Lockfile and initial migration committed; CI green
- [ ] HTTPS/TLS everywhere; HTTP redirects to HTTPS
- [ ] `CORS_ORIGINS` restricted to the real admin origin (no `*`)
- [ ] Strong, unique `JWT_ACCESS_SECRET` per environment
- [ ] Database and backups encrypted; restore tested
- [ ] Redis not publicly exposed
- [ ] S3 bucket private (when audio is added)
- [ ] Least-privilege IAM roles for API and worker
- [ ] Audit logs retained per college policy
- [ ] Monitoring/alerts without PII in logs
- [ ] `migrate deploy` in the release process
- [ ] Seed demo accounts disabled or passwords rotated in production
- [ ] Privacy notice, recording consent and retention policy approved
- [ ] Data residency confirmed (India / `ap-south-1`)
- [ ] Emergency escalation contacts documented (Dean, counsellors, out-of-hours)

---

## 8. Known limitations of the base

- **Rate limiting is in-process.** With more than one API replica, limits are per instance. Move throttler storage to Redis before scaling out.
- **Admin session tokens are in `sessionStorage`.** Acceptable for a base; evaluate HttpOnly SameSite cookies before production.
- **No refresh-token cookie flow.** Tokens are returned in the response body and stored by the client.
- **No email verification or password reset.** Add before real users.
- **No MFA.** Consider for Super Admin and HOD accounts.
- **Worker is a skeleton.** It has a noop queue only.
- **No AI, audio, summaries, escalations or notifications.** Schema placeholders only.
- **Swagger is enabled in all environments.** Disable or protect `/api/docs` in production if policy requires.

---

## 9. Collaboration checklist

- [ ] Private GitHub repository created
- [ ] `main` protected: PR required, CI required, no force-push
- [ ] `CONTRIBUTING.md` and PR template added
- [ ] `.nvmrc` respected (`nvm use`)
- [ ] Secrets shared via password manager, never chat or Git
- [ ] Staging environment provisioned with synthetic data
- [ ] At least one other developer completes onboarding from a clean clone
- [ ] Issue labels and a simple roadmap (Phase 3–6) agreed
