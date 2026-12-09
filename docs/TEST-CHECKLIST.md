# Test Checklist

## Development-only test accounts

All accounts use `RotaTest!2026`. These are fictional seed accounts for the development database only. The seed command refuses to run in production.

### Administrator

| Email | Password |
| --- | --- |
| `admin@phylliscourt.test` | `RotaTest!2026` |

### Managers (3)

| Name | Email | Password |
| --- | --- | --- |
| Oliver Ashworth | `oliver.ashworth@phylliscourt.test` | `RotaTest!2026` |
| Isla Bramley | `isla.bramley@phylliscourt.test` | `RotaTest!2026` |
| Harry Carver | `harry.carver@phylliscourt.test` | `RotaTest!2026` |

### Supervisors (7)

| Name | Email | Password |
| --- | --- | --- |
| Ava Dunmore | `ava.dunmore@phylliscourt.test` | `RotaTest!2026` |
| George Ellwood | `george.ellwood@phylliscourt.test` | `RotaTest!2026` |
| Mia Fairley | `mia.fairley@phylliscourt.test` | `RotaTest!2026` |
| Noah Gaskell | `noah.gaskell@phylliscourt.test` | `RotaTest!2026` |
| Grace Hadley | `grace.hadley@phylliscourt.test` | `RotaTest!2026` |
| Leo Ingram | `leo.ingram@phylliscourt.test` | `RotaTest!2026` |
| Freya Jessop | `freya.jessop@phylliscourt.test` | `RotaTest!2026` |

### Restaurant – Permanent (15)

| Name | Email | Password |
| --- | --- | --- |
| Oscar Kendrick | `oscar.kendrick@phylliscourt.test` | `RotaTest!2026` |
| Lily Lowther | `lily.lowther@phylliscourt.test` | `RotaTest!2026` |
| Charlie Marsden | `charlie.marsden@phylliscourt.test` | `RotaTest!2026` |
| Ella Norbury | `ella.norbury@phylliscourt.test` | `RotaTest!2026` |
| Alfie Oakley | `alfie.oakley@phylliscourt.test` | `RotaTest!2026` |
| Poppy Pennington | `poppy.pennington@phylliscourt.test` | `RotaTest!2026` |
| Evie Quayle | `evie.quayle@phylliscourt.test` | `RotaTest!2026` |
| Archie Radcliffe | `archie.radcliffe@phylliscourt.test` | `RotaTest!2026` |
| Ruby Sutton | `ruby.sutton@phylliscourt.test` | `RotaTest!2026` |
| James Thornbury | `james.thornbury@phylliscourt.test` | `RotaTest!2026` |
| Chloe Underwood | `chloe.underwood@phylliscourt.test` | `RotaTest!2026` |
| Freddie Vickers | `freddie.vickers@phylliscourt.test` | `RotaTest!2026` |
| Daisy Whitlock | `daisy.whitlock@phylliscourt.test` | `RotaTest!2026` |
| Arthur Yardley | `arthur.yardley@phylliscourt.test` | `RotaTest!2026` |
| Millie Ainsworth | `millie.ainsworth@phylliscourt.test` | `RotaTest!2026` |

### Restaurant – Casual (6)

| Name | Email | Password |
| --- | --- | --- |
| Lucas Kingsley | `lucas.kingsley@phylliscourt.test` | `RotaTest!2026` |
| Hannah Langford | `hannah.langford@phylliscourt.test` | `RotaTest!2026` |
| Isaac Mowbray | `isaac.mowbray@phylliscourt.test` | `RotaTest!2026` |
| Matilda Nettleton | `matilda.nettleton@phylliscourt.test` | `RotaTest!2026` |
| Reuben Oldfield | `reuben.oldfield@phylliscourt.test` | `RotaTest!2026` |
| Florence Prescott | `florence.prescott@phylliscourt.test` | `RotaTest!2026` |

### Bar (11)

| Name | Email | Password |
| --- | --- | --- |
| Theo Blakemore | `theo.blakemore@phylliscourt.test` | `RotaTest!2026` |
| Rosie Crossley | `rosie.crossley@phylliscourt.test` | `RotaTest!2026` |
| Max Darnell | `max.darnell@phylliscourt.test` | `RotaTest!2026` |
| Lucy Eastwood | `lucy.eastwood@phylliscourt.test` | `RotaTest!2026` |
| Ethan Fenwick | `ethan.fenwick@phylliscourt.test` | `RotaTest!2026` |
| Samuel Garside | `samuel.garside@phylliscourt.test` | `RotaTest!2026` |
| Phoebe Holloway | `phoebe.holloway@phylliscourt.test` | `RotaTest!2026` |
| Joshua Ibbotson | `joshua.ibbotson@phylliscourt.test` | `RotaTest!2026` |
| Imogen Jardine | `imogen.jardine@phylliscourt.test` | `RotaTest!2026` |
| Toby Rowntree | `toby.rowntree@phylliscourt.test` | `RotaTest!2026` |
| Esme Stanhope | `esme.stanhope@phylliscourt.test` | `RotaTest!2026` |

## Phase 1 verification

- [x] Run `pnpm --filter @workspace/db run push` against the development database.
- [x] Run `pnpm --filter @workspace/api-server run seed` against the development database.
- [x] Sign in as Administrator through the Replit browser preview.
- [x] Sign in and out through the API with all 42 mirror-team accounts.
- [ ] Inspect sign-in and authenticated screens in Expo Go.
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

## Phase 2 — Staff, contracts, and shift patterns

- [x] Push the Phase 2 schema to the development database and seed the 24 / 32 / 40 contract quick picks.
- [x] Seed the Fixed-shift, Short-shift, Standard, and supervisor pattern examples while retaining all existing test passwords.
- [x] Confirm Manager and Administrator can list the team and active staff areas; Staff receives 403 for team management.
- [x] Confirm Managers cannot access the Administrator-only user list.
- [x] Confirm a Staff user can read their own fixed set shifts through Profile.
- [x] Confirm a five-hour Short shift, a 16:00 Standard start, and a Manager contract change away from 40 hours are rejected by the API.
- [x] Generate and regenerate a week; Restaurant Monday shows the seeded 08:00–13:00 Fixed shift as `custom` cover without duplicating it.
- [x] Run scheduling, coverage, and mirror-CSV unit tests; all 15 tests pass.
- [ ] As a Manager, test a quick-pick and typed contract value such as 12, then save a profile.
- [ ] As a Manager, create and edit set shifts and usual patterns in the signed-in mobile UI.
- [x] Exercise administrator account creation, temporary-password sign-in, deactivation, session revocation, and rejection of a later login through the API.
- [x] Confirm activity logs contain before and after values for employment, set-shift, pattern, account creation, and deactivation API changes.
- [ ] Inspect the signed-in Team, staff-detail, Profile, and Users screens and large-text behavior in Expo Go.

## Phase 2b — Mirror test team

- [x] Copy the supplied 42-person CSV byte-for-byte to `docs/seed/mirror-team.csv`.
- [x] Run usual-pattern and set-shift validation for all 42 imported people before changing staff records.
- [x] Preserve the Administrator account; deactivate old non-Administrator test accounts and revoke their sessions.
- [x] Show 42 staff in the Managers (3), Supervisors (7), Restaurant – Permanent (15), Restaurant – Casual (6), and Bar (11) groups.
- [x] Confirm the 40-hour profile has a five-day pattern and “40 of 40 contracted hours”.
- [x] Confirm the 30-hour profile has a three-day, 24-hour pattern and “24 of 30 contracted hours”.
- [x] Confirm the Fixed Bar profile has Mon/Wed/Thu/Fri 08:00–13:00 shifts.
- [x] Confirm the Short-shift profile has Sun 12:00–16:00.
- [x] Recalculate next week’s draft coverage and verify all fixed/short set shifts appear as custom cover.
- [x] Run the API tests and type checks.

## Phase 3B-1 — Auto-assignment and rota review

- [x] Push assignment labels, generated-surplus support, and the draft-build marker to the development database.
- [x] Generate and build the next Monday-start draft week (`2026-12-14`) with a Manager account.
- [x] Build the same draft again and confirm assigned slot identities and labels remain stable.
- [x] Build with a Supervisor account; confirm Staff receives 403 and an ungenerated week returns 404.
- [x] Confirm the team still contains 42 people in Managers (3), Supervisors (7), Restaurant – Permanent (15), Restaurant – Casual (6), and Bar (11).
- [x] Confirm all 12 Fixed/Short set-shift slots remain assigned to their owners and keep the original set-shift reason.
- [x] Confirm no Manager or Casual is auto-assigned; no person exceeds 40 hours or five work days; every open area/day has Supervisor cover.
- [x] Confirm preserved manual assignments count toward a person’s rest and weekly-hour limits.
- [x] Development acceptance for 2026-12-14: 136 assigned slots, 12/12 set-shift owners, 1 Short / 30 On target / 1 Over, 31 unfilled, 0 surplus, and 0 supervisor gaps; rebuilding stayed stable.
- [x] Run assignment-engine tests for order, area approvals, ownership, daily and weekly limits, rest on both week boundaries, and the UK spring clock change.
- [x] Run all 30 API tests and the full workspace typecheck.
- [ ] Inspect the signed-in rota grid, hours panel, accessible colour legend, and larger text in Expo Go.
- [x] Confirm `/rota/settings` returns only its six planning fields to Manager, Supervisor, and Staff with `view_rota`; Staff without `view_rota` receives 403.
- [x] Confirm Manager receives 403 for both `/admin/settings` methods, then logs in as Oliver, calculates the 14 December week, and builds it successfully.
