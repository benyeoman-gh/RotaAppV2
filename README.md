# Rota app V2

An independent Phase 1 foundation for Phyllis Court Club's staff rota app. This repository contains a new Expo mobile app, a TypeScript API, a PostgreSQL schema, and project documentation. It does not contain code imported from the user's earlier apps.

## Phase 1 scope

- Email/password sign-in for administrator-created accounts
- Database-backed roles and permissions with API-side authorization
- Staff profiles with restricted contact edits and address privacy
- Admin screens for user roles, permissions, areas, opening hours, and club settings
- Activity logging for sign-ins and required administrative/profile changes

Rota building, shifts, leave, swaps, requests, notifications, insights, and cover remain out of scope.

## Development

This Replit project uses pnpm workspaces and Replit's built-in PostgreSQL database.

```sh
pnpm install
pnpm --filter @workspace/db run push
pnpm --filter @workspace/api-server run seed
```

Use the managed Replit workflows to run the API server and the Expo app. The test seed creates fictional accounts documented in `docs/TEST-CHECKLIST.md`; it refuses to run when `NODE_ENV=production`.

## Project map

- `artifacts/rota-app-v2` — Expo Router mobile app
- `artifacts/api-server` — Express API
- `lib/db/src/schema` — Drizzle/PostgreSQL schema
- `lib/api-spec/openapi.yaml` — API contract source
- `docs/SPEC.md` — supplied Phase 1 requirements
- `docs/DECISIONS.md` — implementation decisions
- `docs/BACKLOG.md` — phase tracking
- `docs/TEST-CHECKLIST.md` — verification and development test accounts

Read `replit.md` before continuing development. It contains the standing project rules.
