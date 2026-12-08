# Statement of Requirements – paste full text here

Build the FOUNDATIONS (Phase 1 only) of a staff rota app for Phyllis Court Club, a members' club with one site. Later phases will add rota building, shifts, requests and insights, so design for that but DO NOT build those features yet.

TECH
- Expo (React Native) mobile app in TypeScript, using Expo Router.
- A Node/TypeScript API server and Replit's built-in PostgreSQL database.
- Authentication: email + password. Use Replit Auth if it works properly with the Expo mobile app; otherwise implement it in the API server with hashed passwords and tokens stored in expo-secure-store. NO public sign-up: accounts are created by an Administrator (seed data for now).
- All permission checks must happen on the API server, not just by hiding buttons in the app.

ROLES & PERMISSIONS (must be data-driven, not hard-coded)
- Tables: users, roles, permissions, role_permissions, user_roles. One user can have MORE THAN ONE role.
- Roles: Administrator, Manager, Supervisor, Staff.
- Seed these permissions and assign them:
  - Administrator: every permission, including manage_users, manage_roles, manage_settings, manage_areas.
  - Manager: build_rota, publish_rota, approve_shift_applications, approve_swaps, approve_hours_requests, record_actual_times, manage_contracts, manage_staff_areas, approve_leave, override_hours_cap, view_activity_log, manage_cover, manage_rota_settings, view_addresses, decide_withdrawals, view_insights_all.
  - Supervisor: build_rota, publish_rota, approve_shift_applications, approve_swaps, approve_hours_requests, record_actual_times, view_insights_all.
  - Staff: view_rota, view_own_shifts, apply_for_shifts, request_swaps, report_sickness, request_leave, edit_own_contact_details, view_own_insights.
- Admin screen to view roles and tick/untick their permissions, and to give users roles.

AREAS, HOURS & SETTINGS
- Areas table, seeded with: Bar, Restaurant, Management. Admin can add, rename and retire areas.
- staff_area_approvals table (a staff member can be approved for one or more areas). No screen needed yet.
- Opening hours per area per weekday: Mon–Sat 07:00–23:00, Sun 07:00–20:00. Admin can edit.
- A settings table with these defaults, editable on an Admin settings screen:
  weekly_hours_cap = 40, withdrawal_notice_hours = 48, auto_select_hours = 48, urgent_shift_hours = 24, contracted_first_priority = false, contracted_hours_presets = [10, 20, 30, 40], week_starts = Monday.

STAFF PROFILE (basic version)
- staff_profiles table: user_id, full_name, phone, postcode (required), address (optional), emergency_contact_name, emergency_contact_phone, under_18 (true/false), contract_type (contracted or casual), contracted_hours_per_week, overtime_entitled (true/false).
- Profile screen: users can view their profile and edit ONLY phone, address, postcode and emergency contact. Other fields are read-only for now.
- Only users with view_addresses (Manager, Admin) may ever receive another person's address from the API.

ACTIVITY LOG
- activity_log table: who, what action, what record, when, before/after details.
- Log logins, role/permission changes, settings changes and profile edits. No viewing screen yet.

APP SCREENS & NAVIGATION
- Login screen.
- Bottom tabs that depend on the user's permissions:
  Home (shows "Hello, [name]" and placeholder "Your next shift will appear here"), My Shifts (placeholder), Rota (placeholder; only with view_rota or build_rota), Requests (placeholder), Insights (placeholder), Profile, Admin (only with manage_settings).
- Admin section: Users & Roles, Roles & Permissions, Areas, Opening Hours, Settings.
- Placeholder screens should simply say "Coming in a later phase".

ACCESSIBILITY (from day one)
- Every button and input has an accessibility label; supports large text; strong colour contrast; tap targets at least 44x44; never use colour alone to show meaning.

SEED DATA (test data only, no real people)
- 1 Administrator, 1 Manager (who also has the Staff role), 2 Supervisors, 4 contracted staff (10, 20, 24 and 30 hours), 4 casual staff. Spread approvals across Bar and Restaurant; Manager and Supervisors approved for Management too. Give them simple test passwords and list the logins in docs/TEST-CHECKLIST.md.

PROJECT DOCS – create these files
- replit.md containing these standing rules for all future work:
  1. Read docs/SPEC.md before every task; requirement IDs (e.g. OPEN-04) refer to it.
  2. Only build what the current prompt asks for. Do not add features from later phases.
  3. All permission checks happen on the server.
  4. Never delete or rewrite working features or database tables unless explicitly asked; propose changes first.
  5. After each task, update docs/BACKLOG.md and docs/DECISIONS.md and add test steps to docs/TEST-CHECKLIST.md.
  6. Keep accessibility rules on every screen.
  7. Weeks run Monday to Sunday; times in UK time (Europe/London).
- docs/SPEC.md with the heading "Statement of Requirements – paste full text here".
- docs/DECISIONS.md, docs/BACKLOG.md (list phases 1–12 from the plan, Phase 1 in progress), docs/TEST-CHECKLIST.md.

DO NOT BUILD YET
Rota builder, shifts, weekly templates, patterns, availability, leave, open shifts, swaps, sickness, notifications, insights charts, cover, distance calculation, events, banqueting, kitchen.

The Phase 3A brief below supersedes this list only for the coverage demand editor, coverage engine, draft shift slots, and coverage results that it explicitly describes. The other listed features remain out of scope.

DONE WHEN
1. I can log in on my phone in Expo Go as each test user.
2. Staff see Home, My Shifts, Rota, Requests, Insights, Profile — but NOT Admin.
3. Supervisors and the Manager see the same plus nothing admin-only.
4. The Administrator sees the Admin section and can change a setting, add an area, and tick a permission for a role — and the change sticks after reopening the app.
5. A Staff user can edit their phone number but cannot change their contract hours, and cannot fetch someone else's address from the API.
6. The activity_log table records those actions.

## Phase 3A — Coverage demand grid and coverage engine

Build only the items in this section. Keep the existing Phase 1 features working. Requirement IDs: `SHIFT-01`, `SHIFT-02`, `SHIFT-04`, `SHIFT-05`, `COV-01`–`COV-08`, and `AREA-02`.

### Settings (`SHIFT-01`, `SHIFT-02`)

- Add editable Admin settings with defaults: `shift_length_hours = 8`, `paid_break_minutes = 30`, `min_rest_hours = 11`, and `min_days_off_per_week = 2`.
- The paid break value is informational only. The full 8-hour shift remains paid.
- The latest start time is the area's closing time minus shift length: 15:00 Monday–Saturday and 12:00 Sunday with the current opening hours.

### Coverage demand (`COV-01`, `COV-02`, `COV-03`, `AREA-02`)

- Store defaults in `coverage_demand_default(area_id, weekday, hour, people_needed)` and week-specific values in `coverage_demand_override(area_id, date, hour, people_needed)`.
- Each value represents the required headcount for one opening-hour bucket, where hour `7` represents 07:00–08:00.
- In the Rota tab, users with `build_rota` can choose Bar or Restaurant and a weekday, then increase or decrease the demand for each open hour.
- Users can copy the selected day's values to other weekdays.
- “Edit a specific week” starts from defaults and saves overrides against the selected week's dates. Other weeks keep their defaults.
- Management has no coverage demand.
- Seed the following weekly defaults:
  - Restaurant Monday–Friday: 07–10 = 3, 10–12 = 3, 12–15 = 7, 15–18 = 3, 18–22 = 7, 22–23 = 3.
  - Restaurant Saturday: 07–10 = 3, 10–12 = 4, 12–15 = 9, 15–18 = 4, 18–22 = 9, 22–23 = 3.
  - Restaurant Sunday: 07–10 = 3, 10–12 = 4, 12–16 = 10, 16–20 = 4.
  - Bar Monday–Thursday: 07–11 = 2, 11–17 = 3, 17–23 = 5.
  - Bar Friday–Saturday: 07–11 = 2, 11–17 = 4, 17–23 = 7.
  - Bar Sunday: 07–11 = 2, 11–17 = 5, 17–20 = 3.

### Coverage engine and storage (`COV-05`, `COV-06`)

- Keep the coverage engine in a separate, unit-tested API-server module.
- For one area and date, accept hourly demand, opening and closing times, shift length, and fixed custom-shift cover.
- Start hourly cover at the fixed custom shifts. For every opening hour `h`, while cover is below demand, create a shift starting at `min(h, latest_start)` and ending one shift length later. Add its cover to every hour it spans.
- Return generated slots; demand and cover for every opening hour; `needed_hours` (sum of demand); `rostered_hours` (generated slots plus fixed custom-shift hours); efficiency as needed divided by rostered hours; and per-hour Short or Extra values.
- Store weeks in `rota_weeks(id, week_start_date, status)` where weeks start Monday and status is `draft` or `published`.
- Store slots in `shift_slots(id, rota_week_id, area_id, date, start_time, end_time, source, assigned_user_id, status, reason)`. Source is `engine`, `manual`, or `custom`. Assignment is null and status is `unfilled` in this phase.
- Unit tests cover the required worked example (five slots starting at 07:00, 09:00, 11:00, 12:00, and 15:00), the Sunday latest start of 12:00, and a fixed custom shift from 07:00–13:00 counting as cover.

### Weekly generation (`COV-05`, `COV-06`)

- A `build_rota` user chooses a Monday-start week and calculates Bar and Restaurant coverage for all seven days using week overrides where present.
- Save generated slots in a draft week.
- Recalculating a draft week replaces only engine-generated slots. Preserve manual and custom slots. Never change a published week.
- Until usual patterns, leave, availability, and blocked-day data exist, weekly generation uses zero custom-shift cover. The pure engine still accepts fixed custom-shift cover.

### Results and manual edits (`COV-07`, `COV-08`)

- Show weekly summaries per area and in total: needed hours, rostered hours, efficiency, slot count, and counts by shift start time.
- Show daily results per area: slots, hourly demand-versus-cover bars, and text labels `Short`, `Extra`, or `OK`. Do not use colour alone.
- A Manager or Supervisor with `build_rota` can change a draft slot's start time within opening time and latest start, or add/delete a slot. Mark changed slots as `manual`.
- Refresh hourly coverage and efficiency after every manual edit.
- Published weeks are immutable.

### Explicitly out of scope

Do not build staff assignments, a staff rota grid, hours checking, Manager In/Off, publishing to staff, open shifts, notifications, insights, usual patterns, custom-shift management, leave, availability, or blocked-day workflows.

### Phase 3A acceptance

1. A user with `build_rota` can edit Bar and Restaurant demand, copy weekdays, and create a week override.
2. Calculating creates shift slots for a whole week.
3. The required unit tests pass, including the five-slot worked example.
4. Daily results show demand versus cover with text status labels and correct efficiency.
5. Changing a slot start immediately updates cover and efficiency.
6. Backlog, decisions, and test checklist reflect this phase.
