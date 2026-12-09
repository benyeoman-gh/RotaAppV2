# Backlog

## Phase 1 — Foundations

- Status: implementation complete; Expo Go acceptance check pending.
- Deliver the authenticated mobile shell, data-driven roles, staff profile, areas, opening hours, settings, test seed, and activity log.
- API behavior, database setup, production seed guard, and administrator sign-in in the Replit browser preview are verified. Physical-device sign-in and role-specific screens in Expo Go still need acceptance testing.
- Acceptance: see the six “DONE WHEN” cases in `docs/SPEC.md`.

## Phase 3A — Coverage demand and engine

- Status: implementation complete; API and type checks pass, with signed-in screen acceptance still pending in Expo Go.
- Scope: Bar and Restaurant hourly demand, week overrides, coverage calculation, draft shift slots, and coverage results.
- Explicitly excludes staff assignments, publishing, leave, patterns, availability, blocked days, and later-phase workflows.

## Phase 3B-1 — Auto-assignment and rota review

- Status: implementation complete; the 42-person development API acceptance passed. Signed-in mobile-screen acceptance remains pending.
- Scope: draft-only assignment of contracted Standard staff and set-shift owners; week grid by team; contracted-hours checks; supervisor warnings; labelled surplus shifts.
- Managers and Casuals are not auto-assigned. Manual placement, publishing, and later Phase 3 work remain out of scope.
- Rota planning reads its limited settings through `/rota/settings`; Administrator settings remain protected by `manage_settings`.

## Phases 2–12

Phase 2 and Phase 3A are now scoped by their separate briefs. Keep other phases and any additional Phase 3 work not started until their requirements are supplied.

| Phase | Status | Scope |
| --- | --- | --- |
| 2 | Implementation complete; signed-in Expo acceptance pending | Staff contracts, teams, set shifts, usual patterns, account creation/deactivation, and set-shift coverage |
| 2b | Import and API verification complete; signed-in Expo acceptance pending | Re-runnable CSV seed for 42 fictional staff, with validated schedules and next-week custom coverage |
| 3 | Phase 3A and Phase 3B-1 implemented | Coverage demand, draft assignments, team grid, and hours/supervisor checks; later Phase 3 scope not started |
| 3B-1 | Implemented; signed-in mobile acceptance pending | Auto-assign contracted staff to draft slots and review weekly cover |
| 4 | Not started | Not provided in supplied plan |
| 5 | Not started | Not provided in supplied plan |
| 6 | Not started | Not provided in supplied plan |
| 7 | Not started | Not provided in supplied plan |
| 8 | Not started | Not provided in supplied plan |
| 9 | Not started | Not provided in supplied plan |
| 10 | Not started | Not provided in supplied plan |
| 11 | Not started | Not provided in supplied plan |
| 12 | Not started | Not provided in supplied plan |
