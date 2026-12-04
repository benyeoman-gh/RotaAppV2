# Decisions

## Phase 1 scope

- Build only the foundations requested in Phase 1. Future rota and shift workflows remain placeholders.
- The supplied brief does not name phases 2–12; those entries remain unscoped in the backlog rather than inventing requirements.

## Authentication

- Use administrator-created email/password accounts with server-side password hashing. Replit Auth uses individual Replit identities and does not fit the required seeded club accounts.
- Issue opaque session tokens, store only token hashes in PostgreSQL, and store the mobile token in Expo SecureStore. Public sign-up is not provided.
- The development seed command refuses to run when `NODE_ENV=production`. Re-running it resets only the seeded accounts' known test passwords and active status; profile and app settings are preserved.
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
