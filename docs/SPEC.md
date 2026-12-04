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

DONE WHEN
1. I can log in on my phone in Expo Go as each test user.
2. Staff see Home, My Shifts, Rota, Requests, Insights, Profile — but NOT Admin.
3. Supervisors and the Manager see the same plus nothing admin-only.
4. The Administrator sees the Admin section and can change a setting, add an area, and tick a permission for a role — and the change sticks after reopening the app.
5. A Staff user can edit their phone number but cannot change their contract hours, and cannot fetch someone else's address from the API.
6. The activity_log table records those actions.
