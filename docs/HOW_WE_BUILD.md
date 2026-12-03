# How We Build This App — A Beginner's Guide

This is **not** about what the app does. It is about how source code becomes a
running app, and where you fit in as a developer.

Read this once end-to-end. Then use it as a reference.

---

## 1. The one mental model

Every app in this repo goes through the same four stages:

```text
   SOURCE CODE            BUILD                 ARTIFACT              RUNS ON
   .ts / .tsx      →   compiler/bundler   →   dist/ or .next/   →   a server
   (what you write)    (tsc, Metro, Next)     (what runs)           or a phone
```

You edit **source**. The machine turns it into an **artifact**. The artifact is
what actually runs.

- You never run `.tsx` directly. Something compiles or bundles it first.
- In development, that happens automatically and instantly (a "dev server").
- For production, it happens once, producing files you deploy.

That's the whole game. Everything below is detail on top of this.

---

## 2. Words you will hear

| Term | Plain meaning |
|---|---|
| **Monorepo** | One Git repository containing several apps and shared packages |
| **Workspace** | A folder inside the monorepo with its own `package.json` |
| **Package** | A reusable bundle of code with a name, e.g. `@rec/shared-types` |
| **Dependency** | Code your package needs from somewhere else |
| **Build** | Turn source into runnable output (`dist/` or `.next/`) |
| **Bundle** | Many files packed into one file the browser/phone can load |
| **Bundler** | The tool that does bundling: Metro (mobile), webpack/Turbopack (Next) |
| **Transpile** | Convert modern TypeScript/JSX into older JS the runtime understands |
| **Dev server** | A long-running process that rebuilds on save and serves the app |
| **HMR** | Hot Module Replacement — update the screen without a full reload |
| **Artifact** | The output of a build; what you deploy |
| **Migration** | A versioned SQL change to the database schema |
| **Seed** | A script that inserts demo data |
| **Lockfile** | `pnpm-lock.yaml` — pins exact dependency versions |
| **CI** | Continuous Integration — a server runs lint/tests/build on every push |
| **CD / deploy** | Shipping a build to a real server or store |
| **Container / Docker** | A packaged, isolated runtime for an app |

---

## 3. Why the repo looks like this

```text
rec-wellness/
├── apps/            ← things that RUN (deployable)
│   ├── api/         ← NestJS server
│   ├── admin-web/   ← Next.js website
│   ├── mobile/      ← Expo / React Native app
│   └── worker/      ← background job process
├── packages/        ← things that are IMPORTED (not deployed alone)
│   ├── shared-types/← enums, permissions, API types
│   ├── validation/  ← Zod input schemas
│   └── config/      ← shared ESLint / TypeScript / Prettier settings
└── infrastructure/  ← Dockerfiles for deployment
```

**Rule of thumb:**

- If it has a `main`/`start` and listens on a port or runs on a device → `apps/`.
- If other code imports it and it has no runtime of its own → `packages/`.

Why share code? Suppose the API says a role is `"FACULTY_MENTOR"`. If the mobile
app typed it as `"MENTOR"`, you'd get a bug that only appears at runtime. With
`@rec/shared-types`, both import the **same constant**. One change, everywhere.

---

## 4. Build order matters (the dependency graph)

Apps depend on packages:

```text
@rec/config
     │
@rec/shared-types ──┐
     │              │
@rec/validation ────┤
     │              │
     ├── @rec/api   ├── @rec/admin-web
     └── @rec/worker└── @rec/mobile
```

`shared-types` must be **built first**, because the apps import its compiled
`dist/`, not its source. If `dist/` is missing or stale, typechecking fails with
"cannot find module @rec/shared-types".

Turborepo encodes this in `turbo.json`:

```json
"build": { "dependsOn": ["^build"] }
```

The `^` means: *build my dependencies before me.* So `pnpm build` runs in the
correct order automatically. You don't wire it by hand.

**Practical consequence:** after you change a file in `packages/shared-types` or
`packages/validation`, rebuild it before running an app:

```bash
pnpm --filter @rec/shared-types build
pnpm --filter @rec/validation build
```

Or just run `pnpm build` at the root.

---

## 5. Frontend, concretely

### 5.1 Routes are folder names

Both frontends use **file-based routing**. You don't write a central route table;
the folder tree *is* the route table.

**Next.js admin** (`apps/admin-web/src/app/`):

```text
src/app/
├── login/page.tsx                  → /login
├── (dashboard)/                    ← group, not in the URL
│   ├── layout.tsx                  ← shared shell for everything inside
│   ├── dashboard/page.tsx          → /dashboard
│   └── meetings/
│       ├── page.tsx                → /meetings
│       └── [id]/page.tsx           → /meetings/123
```

- `page.tsx` = the screen for that URL.
- `layout.tsx` = wrapper around all child pages (nav, auth check).
- `(dashboard)` = a route group: it organises files without adding `/dashboard`
  to the URL. Useful for sharing a layout.
- `[id]` = dynamic segment; `123` becomes a parameter.

**Expo mobile** (`apps/mobile/app/`):

```text
app/
├── (auth)/login.tsx                → login screen
├── (student)/student/
│   ├── _layout.tsx                 → tab bar for students
│   ├── index.tsx                   → Home tab
│   ├── schedule.tsx                → Schedule tab
│   └── sessions.tsx                → Sessions tab
└── (mentor)/mentor/
    ├── _layout.tsx
    └── ...
```

The parentheses are **role groups**: the app decides which group to send a user
to after login. The URL is not the point; the navigation stack is.

### 5.2 Page vs component

- A **page** is a route entry point. It composes components and fetches data.
- A **component** is a reusable piece: `<Button>`, `<Card>`, `<ScreenState>`.

Pages live in `app/`. Reusable components live in `src/components/`.

```text
apps/admin-web/src/
├── app/            ← routes (pages)
├── components/     ← reusable UI
└── lib/            ← helpers (api client, formatting)
```

**Don't** put business logic in a page if you will reuse it. Extract it.

### 5.3 Imports: three flavours

```ts
// 1. External package (installed in node_modules)
import { useQuery } from '@tanstack/react-query';

// 2. Workspace package (our shared code)
import { MeetingStatus, Role } from '@rec/shared-types';

// 3. Local file — via the @/ alias
import { Button } from '@/components/ui/button';
```

`@/` is not magic. It's an alias defined in `tsconfig.json`:

```json
"paths": { "@/*": ["src/*"] }
```

So `@/components/ui/button` = `src/components/ui/button`. The alias exists so
you don't write `../../../../components/...`.

**Resolution order** is just "look in these places": workspace package → alias →
relative path → `node_modules`.

### 5.4 What is an `index.ts` (barrel) and should you use one?

A barrel re-exports a folder's public surface:

```ts
// packages/shared-types/src/index.ts
export * from './enums';
export * from './permissions';
export * from './api';
export * from './constants';
```

That's why `import { Role } from '@rec/shared-types'` works — the package's
`main` points at `dist/index.js`, which re-exports everything.

**Use a barrel for a package's public API.** It gives consumers one clean entry
point and lets you move files internally without breaking imports.

**Be careful with barrels for UI components.** A giant `components/index.ts`
that re-exports everything can:

- pull every component into the bundle even when you use one,
- create circular imports (`A` imports barrel, barrel imports `B`, `B` imports `A`).

In this repo, UI imports are **direct** (`@/components/ui/button`), which is
safer. Use barrels deliberately, not everywhere.

### 5.5 Data fetching

We use **TanStack Query**:

```ts
const { data, isLoading, isError } = useQuery({
  queryKey: ['meetings'],
  queryFn: () => api.get('/meetings'),
});
```

Mental model: the component asks for data by **key**; the library caches it,
refetches when needed, and gives you `loading / error / data` states. You do not
write manual `useEffect` fetch loops.

`useMutation` is for writes (create, update), and after success you invalidate
the related query key so lists refresh.

### 5.6 Styles

- **Admin web:** Tailwind classes + shadcn/ui components.
- **Mobile:** React Native `StyleSheet` / component props (React Native Paper).

There is no CSS file for mobile. React Native uses JS style objects.

### 5.7 Environment variables are baked in at build time

```text
NEXT_PUBLIC_API_URL     → compiled into the admin JS bundle
EXPO_PUBLIC_API_URL     → compiled into the mobile JS bundle
```

They are **not** read at runtime like server env vars. If you change the URL,
you must **rebuild** the client. This is why the admin Dockerfile takes the API
URL as a build argument.

Server-only secrets (`JWT_ACCESS_SECRET`, `DATABASE_URL`) live in the API `.env`
and are never sent to a client.

---

## 6. Mobile is different from web

You cannot "open the mobile app" in a browser. Here's why.

A React Native app is JS + a native shell (camera, secure storage, etc.).
The JS is bundled by **Metro** (port 8081). Something must provide the native
shell to run it.

Three ways to get that shell:

| Way | What it is | When to use |
|---|---|---|
| **Expo Go** | A pre-built generic shell app | Fastest development |
| **Development build** | Your own custom shell | Native modules Expo Go lacks |
| **Production build** | Signed APK / IPA | Testers and stores |

`localhost:8081` in a browser is **not the app** — it is Metro's file server.
Because this project has no `react-dom` / `react-native-web`, the browser gets a
bare HTML shell and shows **blank**. That's expected, not a bug.

The Expo Go **SDK version must match the project's SDK version** (both 52 here).
Expo Go supports one SDK at a time, so a newer Expo Go refuses an older project.
That is the "Project is incompatible with this version of Expo Go" screen.

---

## 7. Backend, concretely

The API is layered on purpose:

```text
HTTP request
   │
   ▼
Controller      ← routes, HTTP status, Swagger docs
   │
   ▼
Service         ← business rules, permissions, transactions
   │
   ▼
Prisma Client   ← typed database queries
   │
   ▼
PostgreSQL
```

Example: `POST /meetings`

1. **DTO** validates the body (Zod / class-validator).
2. **Guard** checks the caller's role has `MEETING_CREATE`.
3. **Access policy** checks the caller may act on *this department*.
4. **Service** runs the transaction: create meeting + participant rows.
5. **Prisma** writes to Postgres.
6. **Audit service** records the action.
7. Controller returns `201` with the created meeting.

A **module** groups these files: `meetings.module.ts` wires controller, service
and dependencies together. NestJS's dependency injection creates them for you.

### Database vs code

- `schema.prisma` is the **source of truth** for tables.
- A **migration** is the SQL that moves the real database to match the schema.
  Migrations are committed and applied in order. Never edit an applied one.
- `seed.ts` fills demo data. It must be idempotent: running it twice must not
  duplicate rows.

Typical change:

```bash
# 1. edit schema.prisma
# 2. create + apply a migration
pnpm --filter @rec/api exec prisma migrate dev --name add_something
# 3. regenerate the typed client
pnpm db:generate
# 4. update seed if demo data should include it
pnpm db:seed
```

In production only `prisma migrate deploy` runs — never `migrate dev`.

---

## 8. The four quality gates

Every package exposes the same scripts, so one command runs them everywhere.

| Command | What it answers | Catches |
|---|---|---|
| `pnpm lint` | Is the code style and structure acceptable? | unused vars, unsafe patterns, import order |
| `pnpm typecheck` | Do the types agree across files and packages? | wrong props, missing fields, broken contracts |
| `pnpm test` | Does the logic behave as specified? | wrong permission, duplicate session, bad totals |
| `pnpm build` | Does it actually compile for production? | bundling errors, server/client boundary mistakes |

They fail for different reasons. A passing build does **not** mean the tests
pass, and passing tests do **not** mean the types are right. Run all four.

`pnpm test` uses mocks for the database, so it does not need Postgres running.
`pnpm build` does not need the database either.

---

## 9. Development vs production

### Development

```text
pnpm --filter @rec/api dev        → tsx watch, restarts on save
pnpm --filter @rec/admin-web dev  → next dev, recompiles routes on demand
pnpm --filter @rec/mobile dev     → Metro, rebundles on save
pnpm --filter @rec/worker dev     → tsx watch
```

Dev servers are convenient, slow, and not what you deploy.

### Production

```text
pnpm build
  api        → tsc → apps/api/dist/        → node dist/main.js
  worker     → tsc → apps/worker/dist/     → node dist/index.js
  admin-web  → next build → .next/         → next start
  mobile     → Metro bundle → JS           → EAS Build → APK/IPA
```

Production builds are optimised, minified and reproducible. Docker images wrap
these artifacts so a server can run them without your laptop.

---

## 10. The day-to-day loop

```text
1. Pull latest main
2. Create a branch
3. Start Postgres + Redis (if not running)
4. Start the app you're working on
5. Edit source
6. Watch the dev server reload
7. Run lint + typecheck + tests
8. Fix
9. Commit in small logical chunks
10. Push, open a PR
11. CI runs the same four gates
12. Review, merge
13. Deploy (staging, then production)
```

Start services:

```bash
source ~/Projects/rec-wellness-kickoff/env.sh
~/Projects/rec-wellness-kickoff/start-services.sh
```

---

## 11. Trace one feature end-to-end

Suppose you add a **"Create meeting"** button to the admin portal.

```text
1. UI
   apps/admin-web/src/app/(dashboard)/meetings/page.tsx
   Add <Button onClick={...}>Create</Button>

2. Form + validation
   Reuse a Zod schema from @rec/validation
   (or add one there if it is shared)

3. API call
   apps/admin-web/src/lib/api-client.ts
   POST /api/v1/meetings with the access token

4. Route
   apps/api/src/meetings/meetings.controller.ts
   @Post() + permission decorator

5. Validation
   apps/api/src/meetings/meetings.dto.ts
   Reject bad dates / missing department

6. Permission + scope
   permissions.ts says HOD may create
   access-policy.service.ts checks it is their department

7. Business logic
   apps/api/src/meetings/meetings.service.ts
   Transaction: create meeting + participants

8. Database
   Prisma writes Meeting and MeetingParticipant rows

9. Audit + notifications
   audit log row, notification rows

10. Response
   201 + meeting JSON → UI invalidates ['meetings'] → list refreshes

11. Tests
   meetings.service.spec.ts covers the rule

12. Build
   pnpm build → Next bundles the page, tsc compiles the API
```

That is the full path. When something breaks, ask **which of these 12 steps**
failed. The error message usually tells you.

---

## 12. Errors you will meet, and what they mean

| Error | Meaning | Fix |
|---|---|---|
| `Cannot find module '@rec/shared-types'` | Package not built | `pnpm --filter @rec/shared-types build` |
| `Module not found: query-string` | A dependency was imported but not declared | add it to that app's `package.json` |
| Blank page at `:8081` | Metro is not a website; no web deps | use Expo Go, not a browser |
| `Project is incompatible with this version of Expo Go` | SDK mismatch | install matching Expo Go, or upgrade SDK |
| `P1001: Can't reach database server` | Postgres not running | `start-services.sh` |
| `The column ... does not exist` | Migration not applied or client stale | `migrate deploy` + `db:generate` |
| `Unique constraint failed` | Duplicate row; seed not idempotent | use upsert keyed on the unique fields |
| Type error only in CI | Local `dist/` was stale | run a clean `pnpm build` |
| `EADDRINUSE` | Port already taken | stop the old process, not the database |

---

## 13. What to learn first, in order

1. **Read one page and one component.** Follow every import until you reach a
   package or `node_modules`. That teaches you the dependency graph.
2. **Change text and styles.** Watch HMR update. No build knowledge needed yet.
3. **Add a read-only list.** `useQuery` + a table/list. Learn loading/error states.
4. **Add a form.** `react-hook-form` + Zod + `useMutation`. Learn validation.
5. **Read the controller and service for the endpoint you called.** Learn the
   server side of the same feature.
6. **Change the Prisma schema and make a migration.** Learn why schema, client
   and database must agree.
7. **Write one test for one rule.** Learn to prove behaviour instead of eyeballing.
8. **Run the four gates and read CI.** Learn what "done" means.

You do not need to understand Docker, AWS or CI to write a component. You do
need to understand build order and the four gates to avoid wasting days.

---

## 14. The shortest possible summary

- You write **source**; tools produce an **artifact**; the artifact runs.
- `apps/` run; `packages/` are imported.
- Dependencies build first (`shared-types` → apps).
- Routes are folders; components are reusable pieces; `@/` is a path alias.
- Barrels are for package public APIs, not for every folder.
- Env vars starting `NEXT_PUBLIC_` / `EXPO_PUBLIC_` are baked in at **build** time.
- Mobile needs a native shell; a browser at `:8081` will always look blank.
- Backend is controller → service → Prisma → Postgres.
- Schema changes become **migrations**; demo data is a **seed**.
- "Done" = lint + typecheck + test + build, then review.
