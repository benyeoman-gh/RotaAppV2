# Decisions

## Phase 1 scope

- Build only the foundations requested in Phase 1. Future rota and shift workflows remain placeholders.
- The supplied Phase 2 and Phase 3A briefs authorize only their listed work. Other phases remain unscoped until their requirements are supplied.
- The separately supplied Phase 3A brief authorizes only coverage demand editing, draft shift-slot generation, and coverage results. All other later-phase workflows remain out of scope.

## Authentication

- Use administrator-created email/password accounts with server-side password hashing. Replit Auth uses individual Replit identities and does not fit the required seeded club accounts.
- Issue opaque session tokens, store only token hashes in PostgreSQL, and store the mobile token in Expo SecureStore. Public sign-up is not provided.
- The development seed command refuses to run when `NODE_ENV=production`. The mirror-team import preserves the Administrator and shared settings, replaces each CSV staff profile and schedule on rerun, and deactivates prior non-Administrator `phylliscourt.test` accounts with their sessions revoked.
- The Expo development client uses `REPLIT_DEV_DOMAIN` as the API base; `REPLIT_EXPO_DEV_DOMAIN` remains the Metro/Expo host.

## Permissions and personal data

- Persist roles and permissions as rows and calculate effective permissions from all assigned roles on each authenticated API request.
- Check permissions on the API for every protected action. The UI also hides restricted sections for clarity.
- Profile updates accept only phone, address, postcode, and emergency-contact fields. Contract and employment fields stay read-only.
- Another person's profile, including their address, is returned only when the caller has `view_addresses`.

## Club settings

- Weekday values use Monday = 1 through Sunday = 7.
- Store UK local opening times as `HH:mm`; rota weeks start Monday and the app's intended time zone is `Europe/London`.
- Test accounts, example contact details, and initial settings are development-only; seed operations preserve existing data.

## Phase 3A coverage

- Shift defaults are 8 paid hours, a 30-minute informational break, 11 minimum rest hours, and two minimum days off. The break does not reduce paid or rostered shift hours.
- Hourly demand uses whole-hour buckets. Coverage calculations and manual shift starts require opening, closing, and start times on whole-hour boundaries; reject other boundaries rather than silently misaligning demand.
- Fixed and Short set shifts from active, non-Manager staff count as existing cover when a week is generated. They are stored as `custom` slots with a set-shift marker; regeneration refreshes only those generated rows and engine slots, while preserving unrelated custom and manual slots.
- The coverage engine is unchanged and works on whole-hour buckets. The API adapter maps each overlapping part of a set shift to occupied hourly buckets, while rostered totals retain the exact half-hour-based shift duration.
- Standard usual patterns, leave, availability, and blocked-day data are not coverage inputs in Phase 2. Published weeks reject regeneration and manual edits.
- Week dates are ISO calendar dates that start on Monday. Demand overrides attach to the actual date for each weekday in that week.
- Needed hours equal the sum of hourly demand. Rostered hours include the full duration of every engine/manual/custom slot. Efficiency is needed divided by rostered hours; when rostered hours are zero, report 0% to avoid division by zero.
- Managers and Supervisors use the existing `build_rota` permission for coverage editing and draft slot changes. Staff assignments and publish actions remain out of scope.

## Phase 2b mirror team

- Seed the 42 fictional CSV records only in development. Validate every usual pattern and set shift against the configured opening hours before changing staff records; fail the seed with the person, field, and validator reason if any schedule is invalid.
- Keep the existing Administrator account unchanged and out of the Team member listing. Replace imported staff roles, contact/employment details, area approvals, usual patterns, and set shifts from the CSV; deactivate other old test accounts and revoke their sessions.
- Regenerate the next Monday-start draft coverage week after import so Fixed and Short shifts appear as existing custom cover. Do not alter a published week.

## Phase 3B-1 draft assignment

- Build assignments in policy order: Fixed/Short owners; one Supervisor per open area/day; closest usual-pattern matches; contract top-ups on the busiest unfilled slots; then contract-surplus shifts in the busiest open hours.
- Managers and Casuals are excluded. Fixed/Short staff work only their own set shifts. Standard assignments require an approved area, no more than one shift per day or five working days, at least 11 hours’ actual rest in `Europe/London`, and no more than 40 planned hours.
- Keep `shift_slots.reason` for the set-shift link and store the displayed assignment label separately. Generated surplus uses source `surplus`.
- A draft build resets and recreates only auto-generated assignments and surplus shifts, preserves set-shift ownership and manual slots, rejects published weeks, and writes an activity-log entry.
- Neighboring-week assigned shifts are passed to the pure assignment engine as commitments. Recalculating coverage clears the built marker and generated surplus before a new draft build.

## Rota planning settings access

- Rota planning clients read only the planning fields through `GET /rota/settings`, available to users with `build_rota` or `view_rota`. Its response contains the weekly hours cap, contracted-hours presets, shift length, paid break, minimum rest, and minimum days off.
- Keep both `GET /admin/settings` and `PUT /admin/settings` restricted to `manage_settings`; do not expose unrelated administration settings through the rota endpoint.
