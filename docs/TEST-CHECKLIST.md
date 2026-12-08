# Test Checklist

## Development-only test accounts

All accounts use the password `RotaTest!2026`. These are fictional seed accounts for the development database only. The credentials are visible in this public source repository; the seed command refuses to create them in production.

| Role / profile | Email | Password |
| --- | --- | --- |
| Administrator | `admin@phylliscourt.test` | `RotaTest!2026` |
| Manager + Staff | `manager@phylliscourt.test` | `RotaTest!2026` |
| Supervisor 1 | `supervisor1@phylliscourt.test` | `RotaTest!2026` |
| Supervisor 2 | `supervisor2@phylliscourt.test` | `RotaTest!2026` |
| Contracted, 10 hours | `contracted1@phylliscourt.test` | `RotaTest!2026` |
| Contracted, 20 hours | `contracted2@phylliscourt.test` | `RotaTest!2026` |
| Contracted, 24 hours | `contracted3@phylliscourt.test` | `RotaTest!2026` |
| Contracted, 30 hours | `contracted4@phylliscourt.test` | `RotaTest!2026` |
| Casual 1 | `casual1@phylliscourt.test` | `RotaTest!2026` |
| Casual 2 | `casual2@phylliscourt.test` | `RotaTest!2026` |
| Casual 3 | `casual3@phylliscourt.test` | `RotaTest!2026` |
| Casual 4 | `casual4@phylliscourt.test` | `RotaTest!2026` |

## Phase 1 verification

- [x] Run `pnpm --filter @workspace/db run push` against the development database.
- [x] Run `pnpm --filter @workspace/api-server run seed` against the development database.
- [x] Sign in as Administrator through the Replit browser preview.
- [ ] Sign in to all 12 test accounts using Expo Go.
- [ ] Staff accounts see Home, My Shifts, Rota, Requests, Insights, and Profile; they do not see Admin.
- [ ] Supervisor and Manager accounts see the same non-admin navigation; Manager also has the Staff role.
- [ ] Administrator can open each Admin section.
- [ ] Administrator changes a setting, closes/reopens the app, and sees the saved value.
- [ ] Administrator adds, renames, and retires an area; changes persist.
- [ ] Administrator changes a role permission and assigns multiple roles to a user; changes persist.
- [ ] A Staff account can change its phone number; `contracted_hours_per_week` remains unchanged.
- [ ] A Staff account receives 403 when requesting another user's profile; Manager and Administrator can access it.
- [ ] `activity_log` records successful logins, profile edits, role changes, permission changes, and settings changes.
- [ ] Verify accessible labels, large-text behavior, high contrast, and 44x44 minimum touch targets.

## API smoke checks completed

- [x] Health endpoint responds successfully.
- [x] Administrator and Staff credentials sign in; `/auth/me` returns their permission sets.
- [x] Admin login succeeds by direct request through the Replit development API domain; browser CORS preflight allows the login request headers.
- [x] Staff can read their own profile but receives 403 for another person's profile.
- [x] A Staff request to change contracted hours is rejected.
- [x] An Administrator can save and restore a setting and a role permission.
- [x] An Administrator can assign a second role to a Staff account and restore its original role.
- [x] An Administrator can add, rename, and retire an area; the smoke-test area was removed afterward.
- [x] Only Manager and Administrator can fetch another person's profile/address.
- [x] Activity logs record sign-ins, profile edits, area changes, role changes, permission changes, and settings changes.
- [x] Logout invalidates the session token.
- [x] The seed command refuses to run in production.

## Phase 3A — Coverage tools

- [x] Add coverage demand, override, draft-week, and shift-slot tables to the development database.
- [x] Seed the development database with hourly Bar and Restaurant defaults and the four shift settings.
- [x] Manager and Supervisor can access coverage endpoints; Staff receives 403.
- [x] Confirm all seeded Restaurant and Bar weekday/hour values match `docs/SPEC.md`.
- [x] Save default demand and copy it to another weekday; the saved values persist through the API.
- [x] Save a week-specific override; confirm it affects that week while the default remains unchanged.
- [x] Generate a Monday-start week; confirm it contains Bar and Restaurant results for all seven days.
- [x] Recalculate a draft week; engine slots are replaced while manually edited slots remain.
- [x] A published week rejects recalculation, manual edits, and deletion.
- [x] Change a slot start, add a manual slot, and delete a slot; confirm hourly cover and efficiency recalculate.
- [x] Confirm the Sunday latest shift start is 12:00 with current opening hours.
- [x] Confirm generation uses zero custom-shift cover while source systems are absent.
- [x] Confirm coverage demand and shift start times reject non-whole-hour boundaries rather than misaligning the hourly grid.
- [x] Verify the new UI provides accessible button labels, text status labels, and 44x44 minimum controls in code.
- [ ] Inspect the signed-in coverage screens and large-text behavior in Expo Go.
