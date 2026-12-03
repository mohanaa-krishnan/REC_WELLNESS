# Contributing

## Setup

See `docs/DEPLOYMENT_AND_TEAM.md` §2 and `docs/RUN_ON_OTHER_MACHINE.md`.

```bash
nvm use
corepack enable
pnpm install
cp apps/api/.env.example apps/api/.env   # and the other env files
docker compose up -d
pnpm db:migrate && pnpm db:seed
pnpm dev
```

## Before opening a PR

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

All four must pass. CI runs the same commands.

## Rules

- Branch from `main`; never push directly to `main`.
- One focused change per PR; describe the why, not just the what.
- Commit style: `feat(api): ...`, `fix(mobile): ...`, `chore: ...`, `docs: ...`.
- Never commit `.env`, secrets, tokens, real student data or audio.
- Migrations are reviewed and committed; never edit an applied migration.
- New endpoints need: DTO validation, a permission decorator, resource-level scoping, Swagger annotations and a test.
- Keep AI/human-review boundaries: AI output is a draft; a mentor approves it. No automated diagnosis or risk decisions.

## Environment

Use synthetic seed data only. Staging is for demos; production data never leaves production.
