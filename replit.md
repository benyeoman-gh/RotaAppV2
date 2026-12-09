# Rota app V2

Phase 1 foundations for Phyllis Court Club's staff rota app: secure accounts, staff profiles, role permissions, club areas, opening hours, and basic administration.

## Run & Operate

- `pnpm --filter @workspace/rota-app-v2 run dev` — run the Expo app through its managed workflow
- `pnpm --filter @workspace/api-server run dev` — run the API server through its managed workflow
- `pnpm run typecheck` — full typecheck across all packages
- `PORT=5000 BASE_PATH=/mockup-sandbox/ pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run seed` — add development-only test accounts and initial club settings
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript
- Mobile: Expo, React Native, TypeScript, Expo Router
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/rota-app-v2` — Expo application
- `artifacts/api-server` — shared Express API
- `lib/db/src/schema` — PostgreSQL schema
- `lib/api-spec/openapi.yaml` — API contract source of truth
- `docs/SPEC.md` — v1.3 Statement of Requirements
- `docs/TEST-CHECKLIST.md` — test scenarios and development-only test accounts

## Architecture decisions

- Accounts use administrator-created email/password credentials because seeded club accounts do not use individual Replit identities.
- Mobile sessions are opaque random tokens; the API stores only token hashes and the app stores the token in Expo SecureStore.
- Roles and permissions are database records. Users may have multiple roles, and authorization is checked on the API.
- Development test data is seeded manually and the seed script refuses to run in production.

## Product

Phase 1 includes sign-in, permission-based navigation, staff profiles, and club administration. Phase 2 adds contract and team management, shift types, set shifts, usual patterns, and account administration. Phase 3A adds hourly coverage demand editing, draft shift slots, and coverage results. Phase 3B-1 adds draft-only contracted-staff assignment and a read-only team grid, hours check, and supervisor warnings. Publishing, manual assignment, staff-facing rota workflows, and other later phases remain out of scope.

## User preferences

- Keep this application separate from the user's prior apps and do not reuse their code.
- Build only the phase requested in the current prompt; do not implement later-phase features.
- Keep all permission checks on the API server.
- Maintain accessible screens, UK time (`Europe/London`), and Monday-to-Sunday rota weeks.

## Gotchas

- Read `docs/SPEC.md` before every task; requirement IDs such as `OPEN-04` refer to it.
- Run API code generation after every OpenAPI contract change.
- Apply schema changes to the development database with `pnpm --filter @workspace/db run push`; never add startup-time DDL.
- Do not run the test-data seed command against production.
- Never remove or rewrite working features or database tables unless explicitly asked; propose the change first.
- After every task, update `docs/BACKLOG.md`, `docs/DECISIONS.md`, and `docs/TEST-CHECKLIST.md`.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
