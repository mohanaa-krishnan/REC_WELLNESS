# Security, Privacy & Data Handling Baseline

This document describes the security controls implemented in the Phase 1–2 base build and the institutional privacy/governance requirements that must be satisfied before Phases 3–6 go live.

---

## 1. Implemented Baseline Controls (Phases 1–2)

### Authentication & Session Handling
- **Password hashing:** Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 4`). A dummy verification runs when an email does not exist so timing does not leak account existence.
- **Password policy:** 10–128 characters, requiring at least one uppercase letter, one lowercase letter, and one digit (enforced on user creation; never retroactively applied to login).
- **Access tokens:** Short-lived JWTs (`JWT_ACCESS_TTL`, default `15m`) signed with `JWT_ACCESS_SECRET` (minimum 32 characters). Every authenticated request reloads the user's status from PostgreSQL so suspended or deactivated accounts lose access immediately.
- **Refresh tokens:** Opaque 48-byte random values (`REFRESH_TOKEN_TTL_DAYS`, default `7`). Only the SHA-256 hash is stored in `RefreshToken.tokenHash`; plaintext refresh tokens are never persisted or logged.
- **Rotation & reuse detection:** Every `POST /api/v1/auth/refresh` atomically revokes the presented token and issues a new pair. Presenting an already-revoked token revokes all active refresh tokens for that user and writes an `auth.refresh.reuse_detected` audit record.
- **Mobile & Web token storage:** Mobile stores tokens in `expo-secure-store` (Keychain / Keystore). Admin web stores session tokens in `sessionStorage` (cleared when the tab closes) for the base build; evaluate HttpOnly SameSite cookies before production deployment.

### Authorization (RBAC + Resource Scoping)
- **Server-enforced only:** Client navigation/UI hiding is purely cosmetic. Every non-public endpoint runs `ThrottlerGuard -> JwtAuthGuard -> PermissionsGuard`, followed by resource-level checks in `AccessPolicyService` and `assertAllocationScope`.
- **Role boundaries:**
  - `SUPER_ADMIN`: Institution-wide access; audit log access; department creation.
  - `HOD`: Strictly pinned to `actor.departmentId` for listing, reading, creating/updating students & mentors, and managing allocations.
  - `FACULTY_MENTOR`: Own actively allocated students and same-department mentor mapping only.
  - `COUNSELLOR`: Read access to student/mentor details across departments (flagged/counselling case endpoints will be added in Phase 5).
  - `STUDENT`: Own profile and own active mentor only; requesting another student's `/users/:id` returns `403 Forbidden`.

### Input Validation & Transport Hardening
- Global NestJS `ValidationPipe` with `whitelist: true` and `forbidNonWhitelisted: true` strips/rejects unknown fields on every request.
- Shared Zod schemas in `@rec/validation` validate forms on clients.
- `helmet()` security headers on all routes (relaxed CSP only on `/api/docs` for Swagger UI).
- Explicit CORS allow-list from `CORS_ORIGINS` (no wildcard `*`).
- Rate limiting via `@nestjs/throttler`: 100 req/min global default; strict per-IP limit (`LOGIN_RATE_LIMIT`, default 5 req/min) on `POST /api/v1/auth/login`.

### Logging & Audit Trail
- `LoggingInterceptor` logs HTTP method, path (without query string), status code, and duration only. Request bodies, `Authorization` headers, passwords, tokens, audio keys, and clinical notes are never logged.
- `AuditInterceptor` records actor, action, entity type/id, IP, and timestamp for every write request and every `@Audited` sensitive read.
- `UserView` and `UserSummary` mappers explicitly select safe fields and never return `passwordHash` or token hashes.

---

## 2. Safety Boundary (AI & Clinical Governance)

Per `docs/tech-stack-guide.md` and `docs/product-spec.md`:
- **No AI diagnosis or risk scoring:** Neither the base build nor future phases may use AI to diagnose mental-health conditions, determine counselling eligibility, or make automated escalation decisions.
- **Human-in-the-loop required:** Future AI transcriptions and summary drafts must remain in `DRAFT` state until reviewed and explicitly approved by the faculty mentor.
- **Emergency escalation is human-driven:** Immediate-risk concerns (self-harm or suicidal ideation) must follow REC's direct emergency safety procedure and escalate immediately to the Dean of Student Affairs — an app notification must never replace immediate human intervention.

---

## 3. Future Requirements (Before Phases 4–6 Production)

Before enabling voice recording, transcription, AI summaries, or counselling workflows, obtain written institutional approval on:

1. **Consent capture (`ConsentRecord`):** Capture explicit, versioned consent (`RECORDING`, `AI_PROCESSING`, `DATA_PROCESSING`), explain purpose/access/retention, and define the fallback workflow when a student declines voice recording.
2. **Private audio storage:** Store temporary mentor voice notes in a private, encrypted Amazon S3 bucket (public access blocked, short-lived pre-signed URLs, backend/worker IAM access only). Never store raw audio blobs in PostgreSQL.
3. **Retention & deletion schedule:** Define and automate retention windows for:
   - Temporary audio files (delete after transcription + mentor approval unless policy specifies a short retry window).
   - Transcripts and approved session summaries.
   - Counselling referral & follow-up records (restricted access).
   - Audit logs (append-only retention period).
4. **Data residency & AI subprocessors:** Verify hosting region (e.g., AWS Mumbai `ap-south-1`), backup locations, and each candidate STT/LLM provider's data-processing terms and zero-data-retention guarantees before selecting a vendor.
5. **Production infrastructure:** Enforce HTTPS/TLS everywhere, encryption at rest (RDS, S3, backups), AWS Secrets Manager for secrets, encrypted automated backups with periodic restore drills, and CloudWatch/Sentry monitoring without PII leakage.
