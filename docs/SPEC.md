# Statement of Requirements – Phyllis Court Rota App (Version 1.3)

**Status:** Signed off for build · **Updated:** 9 December 2026
**v1.3 changes:** half-hour start times; publishing 2 weeks ahead; demand numbers set by the rota builder; contract mix confirmed.
**v1.2 changes (from reviewing the real rota):** any contract hours; fixed-shift and short-shift exceptions; teams (Restaurant / Bar); managers on 40-h contracts with IN / OFF / HOLIDAY / timed shift; availability and blocked dates moved to a later phase; casuals placed by hand for now.
**Venue:** Phyllis Court Club (single site)
**Platform:** Replit → Expo (React Native) + Node API + Replit Postgres → Apple App Store (iOS first)

> **How to use:** paste this whole document into `docs/SPEC.md` in Replit whenever it changes. Requirement IDs (e.g. `COV-06`) are referenced in prompts. The app's goal is a **neater, correct** rota — not a copy of the current spreadsheet.

---

## 1. Purpose

1. **Staff** see their shifts simply, pick up extra work, swap shifts and report sickness.
2. **Managers and supervisors** build the rota fast: set hourly demand, the **coverage engine** works out the fewest standard shifts, and the app fills them with the right people.
3. **Everyone** sees clear insight into hours.

---

## 2. Scope

**In scope (v1):** Restaurant, Bar and Management areas; features below.
**Out of scope for now (design must allow adding later):** Events (high priority for a later version — the club's week is driven by events), Banqueting, Kitchen, Regatta, payroll, Stock Controller / Banqueting accounts, Google Play.

### Teams (based on the current rota)
| Team | Who | Contracts |
|---|---|---|
| Managers | F&B managers | 40-hour contracts |
| Supervisors (7) | Bar and/or Restaurant | 5 × 40 h; 2 on fewer hours with fixed shifts |
| Restaurant – Permanent Team | Contracted staff | Mostly 40 h; some fewer |
| Restaurant – Casual | 0-hour | Rotated in weekly (2–5 days) |
| Bar (Members Bar) | Mix | Contracted (e.g. 24 h, 12 h) and 0-hour |

---

## 3. Glossary

| Term | Meaning |
|---|---|
| **Week** | Monday–Sunday, UK time |
| **Standard shift** | Exactly **8 hours** incl. 30-min **paid** break; starts on the hour or half hour |
| **Fixed-shift staff** | Can only work their **set shifts** (e.g. Mon/Wed/Thu/Fri 08:00–13:00) — any length |
| **Short-shift staff** | Can only work **3–4 hours a day**, at **set times** on their profile |
| **Set shifts** | The fixed list of shifts (day, start, end, area) for fixed- or short-shift staff; manager can change them for a particular week |
| **Usual pattern** | A standard-shift person's normal weekly shifts (day, start, area) |
| **Coverage demand** | People needed per hour, per area, per day |
| **Shift slot** | A shift the engine says is needed, before/after a person is assigned |
| **Finish (F)** | Until close — used for manager timed shifts |

---

## 4. Users, roles & permissions

| ID | Requirement |
|---|---|
| ROLE-01 | Roles: Administrator → Manager → Supervisor → Staff; built from configurable permissions; one person can hold several roles; enforced server-side. |
| ROLE-02 | **Administrator:** full control. |
| ROLE-03 | **Managers and Supervisors (day-to-day):** build/publish rota; edit demand; run the engine; place casuals; approve open shifts, swaps, give-aways, hours requests; record actual finish times. |
| ROLE-04 | **Managers only:** contracts, hours, shift type and set shifts; areas/teams; overtime entitlement; leave approval and allowance; 40-h cap override (opted-out staff only); activity log; cover; rota settings; withdrawal decisions; addresses and commute distance. |
| ROLE-05 | **Staff:** view rota and own shifts; apply for open shifts; request hours (casual); swaps/give-aways; leave; sickness; edit own contact details; own insights. |
| ROLE-06 | **Three Managers with identical powers.** Managers hold **40-hour contracts**. |
| ROLE-07 | **Manager day status:** each day a manager is shown as **IN**, **OFF**, **HOLIDAY**, or a **timed shift** (start, end or Finish, optional area). |
| ROLE-08 | **Managers do not count towards hourly cover** (even on a timed shift) and sit outside contracted-hours checks, overtime, the 40-h cap and open shifts. |
| ROLE-09 | **Supervisors** are contracted staff: they count towards cover and follow all hours rules. |

---

## 5. Areas, teams, opening hours & shift rules

| ID | Requirement |
|---|---|
| AREA-01 | Areas: **Restaurant, Bar, Management**; Admin can add/rename/retire. |
| AREA-02 | Each staff member has a **home team** (Restaurant or Bar) and one or more **approved areas**. Default: Permanent Team and Casuals → Restaurant; Members Bar → Bar; cross-trained staff get both. |
| AREA-03 | Opening hours (Bar and Restaurant the same): **Mon–Sat 07:00–23:00; Sun 07:00–20:00**; Admin-configurable per area; closing is a hard finish for planning. |
| SHIFT-01 | **Standard shifts: exactly 8 hours** incl. 30-min paid break = 8 paid hours. Shift length is an Admin setting. |
| SHIFT-02 | Standard start times **on the hour or half hour**: **Mon–Sat 07:00–15:00; Sun 07:00–12:00** (latest start = closing − 8 h). The engine suggests on-the-hour starts; managers can move any shift to a half hour. |
| SHIFT-07 | **Counting half hours for cover:** a person counts towards an hour only if they are in for the **whole** hour (e.g. starting 12:30 counts from 13:00; finishing 20:30 counts up to 20:00). Applies to set shifts too. |
| SHIFT-03 | One shift, one area — no split shifts. |
| SHIFT-04 | **Shift type per person** (Manager sets): **Standard**, **Fixed shifts** or **Short shifts**. |
| SHIFT-05 | **Fixed-shift and short-shift staff** have a list of **set shifts** (weekday, start, end, area), any length (short shifts 3–4 h). These are the **only** shifts they work. A manager can change them for one particular week. |
| SHIFT-06 | Rest rules (Admin settings): **11 h** between shifts; **2 days off** per week. |

---

## 6. Staff profiles

| ID | Requirement |
|---|---|
| PROF-01 | Fields: name, postcode, address (optional), phone, emergency contact, under-18, contract type, contracted hours, overtime entitled, home team, approved areas, shift type, set shifts or usual pattern, 40-h opt-out, holiday allowance. |
| PROF-02 | Contract type: **Contracted** or **Casual (0-hour)**. Managers are contracted (40 h) but excluded from hours rules by ROLE-08. |
| PROF-03 | **Contracted hours: any number** (e.g. 4, 8, 12, 24, 30, 32, 40) with **quick-pick buttons 24 / 32 / 40**. |
| PROF-04 | Staff edit phone, address, postcode, emergency contact; Managers edit everything else. |
| PROF-05 | Address and commute distance visible to Managers/Admin only. |
| PROF-06 | Commute distance from postcode (straight-line miles). *(Later phase.)* |
| PROF-07 | Bulk import from CSV (Admin). |
| PROF-08 | Test data must use fictional names; real staff data only goes into the live, secured app. |

---

## 7. Availability, leave & blocked time *(later phase)*

| ID | Requirement |
|---|---|
| AVAIL-01 | Weekly availability: Available for anything / at certain times / Unavailable. |
| AVAIL-02 | Blocked date ranges. |
| AVAIL-03 | Annual leave: requested, Manager-approved, allowance tracked in hours. |
| AVAIL-04 | Approved leave reduces that week's contracted target. |
| AVAIL-05 | Pattern/set shifts skipped automatically on leave; gap flagged. |
| AVAIL-06 | **Until this phase is built, casual staff are placed on the rota by hand.** |

---

## 8. Coverage engine

| ID | Requirement |
|---|---|
| COV-01 | **Demand grid:** people needed per opening hour, per area, per weekday; + / − entry; copy day to other days. **The manager/supervisor building the rota sets these numbers** from their own judgement; seeded numbers are examples only. |
| COV-02 | Weekly default repeats; can be overridden for a specific week. |
| COV-03 | Supervisors and staff count towards demand; **Managers do not**. |
| COV-04 | At least **1 supervisor per department (Bar, Restaurant) per day**; more allowed. |
| COV-05 | Goal: meet every hour with the **fewest standard 8-hour shifts** (fewest paid hours). |
| COV-06 | Method: (1) count **set shifts** of fixed-/short-shift staff working that area that day as existing cover; (2) sweep hour by hour; where cover < demand, add 8-hour slots starting at that hour or the latest allowed start; (3) repeat until covered. *(Built in Phase 3a.)* |
| COV-07 | Efficiency score = needed ÷ rostered hours; per-hour Short / Extra / OK in text and colour. |
| COV-08 | Day coverage chart; adjusting a slot updates it live. |
| COV-09 | **Assigning people, in order:** (a) fixed-/short-shift staff on their set shifts; (b) one supervisor per department per day; (c) standard contracted staff and supervisors on slots matching their usual pattern (exact or nearest start); (d) top up contracted staff to their weekly hours, busiest slots first; (e) if contracted hours exceed demand, extra shifts go in the busiest hours, labelled **"Surplus (contract)"**; (f) remaining slots stay **Unfilled** — managers/supervisors place **casuals by hand** (open shifts later). |
| COV-10 | Every assignment respects approved areas, rest rules, 2 days off, 40-h cap, one shift per day; leave/availability once built. |
| COV-11 | Each assignment shows why (Set shift / Supervisor cover / Usual pattern / Contract top-up / Surplus / Placed by hand). |
| COV-12 | Manager/Supervisor reviews and edits before publishing. |

---

## 9. Building & publishing the rota

| ID | Requirement |
|---|---|
| ROTA-01 | Usual patterns for standard staff (day, start, area; 8 h); repeat weekly; override per week. |
| ROTA-02 | Contracted hours are a weekly minimum; no carry-over. |
| ROTA-03 | Hours checker: rostered vs contracted — Short / On target / Over; unfilled count. |
| ROTA-04 | Views: week grid grouped by team (Managers, Supervisors, Restaurant Permanent, Restaurant Casual, Bar) with **daily headcount per team**; day view with coverage chart. Shift colours by type (Early / Middle / Late) with text labels. |
| ROTA-05 | Manual add / move / unassign / change start; live rule warnings. |
| ROTA-06 | **Managers row:** IN / OFF / HOLIDAY / timed shift per day (ROLE-07). |
| ROTA-07 | Draft → Published; any Manager or Supervisor can publish. |
| ROTA-08 | Rotas are normally built and published **2 weeks ahead** (sometimes 1). Managers can work on more than one future week at a time; "copy previous week" is available. |
| ROTA-09 | Most staff are on **40 hours** or **0 hours**. Part-time contracted staff (e.g. 24 h = 3 days) can be given an extra day by hand when needed (shows as over contract / overtime). |

---

## 10. Open shifts, applications & urgent cover *(later phase)*

OPEN-01 one rule for all open shifts, immediate alerts · OPEN-02 all eligible staff (not managers) can apply · OPEN-03 >24 h: manager/supervisor picks from applied-first list · OPEN-04 auto-assign first eligible applicant at 48 h; inside 48 h auto-assign straight away · OPEN-05 <24 h first to accept · OPEN-06 thresholds are settings · OPEN-07 contracted-first priority (off) · OPEN-08 first approver wins · OPEN-09 alerts on auto-select and no applicants.

## 11. Requests, swaps, give-aways & withdrawals *(later phase)*

REQ-01 hours requests (casual only, days or date ranges) · REQ-02 swaps: both staff confirm, then manager/supervisor · REQ-03 give-aways · REQ-04 auto eligibility checks · REQ-05 staff withdrawal ≥48 h (setting, global or per person), manager decides re-offer · REQ-06 manager can't withdraw inside 48 h · REQ-07 inside 48 h only sickness.

## 12. Sickness *(later phase)*

SICK-01 reported in app · SICK-02 shift becomes open immediately, managers notified · SICK-03 colleagues see "shift available" only; supervisors see absence without details.

## 13. Hours limits & overtime *(later phase)*

HRS-01 40-h cap on planned hours · HRS-02 staff opt-out, then manager override · HRS-03 cap configurable, per-person limits · HRS-04 actual finish times · HRS-05 overtime = above weekly contracted hours (contracted staff) · HRS-06 casuals: hours worked · HRS-07 late-finish time outside cap · HRS-08 no payroll; managers excluded.

## 14. Cover while a Manager is away *(later phase)*

COVER-01 manager nominates supervisor(s) for dates; prompted on leave · COVER-02 manager powers only, no admin, no addresses · COVER-03 notifications routed to cover · COVER-04 admin emergency cover.

## 15. Staff-facing features *(Phase 4+)*

STAFF-01 calendar of whole rota · STAFF-02 My Shifts (confirmed + pending) · STAFF-03 next shift on home · STAFF-04 push notifications · STAFF-05 add to phone calendar · STAFF-06 offline viewing.

## 16. Insights *(later phase)*

INS-01 coverage/efficiency, contracted allocated vs contracted, worked vs owed, casual hours available, pending requests · INS-02 overtime view · INS-03 casual fairness · INS-04 staff own hours · INS-05 donut charts with text values.

## 17. Activity log & admin warnings

LOG-01 log sensitive actions · LOG-02 visible to managers/admin with filters · LOG-03 admin warnings: a department with no supervisor on a day; no manager IN or on shift on a day; manager away with no cover.

## 18. Admin settings

Roles & permissions · areas · opening hours · contract quick-picks (24/32/40) · shift length (8) · min rest (11 h) · min days off (2) · 40-h cap · withdrawal notice · auto-select (48 h) · urgent (24 h) · contracted-first (off) · holiday year · club postcode.

## 19. Non-functional

NFR-01 accessibility (screen readers, large text, contrast, 44×44 targets, never colour alone) · NFR-02 UK GDPR · NFR-03 App Store readiness (account deletion, privacy policy) · NFR-04 server-side security, logging · NFR-05 phone + tablet/web for rota building · NFR-06 offline viewing, backups · NFR-07 adding Events/Banqueting/Kitchen by configuration · NFR-08 engine builds a week in seconds · NFR-09 **GitHub repository should be private before any real staff data exists.**

## 20. Build order

| Phase | Builds | Status |
|---|---|---|
| 1 | Foundations | ✅ Done |
| 3a | Coverage demand grid + engine + efficiency | ✅ Built (phone check pending) |
| 2 (revised) | Staff management, contracts (any hours), teams/areas, shift types, set shifts, usual patterns; connect set shifts to the engine | ✅ Done (rest-rule bug fixed 9 Dec) |
| **2b** | Import "mirror" test team (fictional names, real structure) | **Next** |
| 3b | Auto-assign + rota grid by team + Managers row + hours checker + manual casual placement + publish | |
| 4 | Staff Calendar, My Shifts, Next Shift | |
| 5 | Availability, blocked dates, leave & allowance | |
| 6 | Open shifts, applications, notifications (TestFlight) | |
| 7 | Sickness, swaps, give-aways, withdrawals, hours requests | |
| 8 | 40-h cap/opt-out, overtime, actual times; cover; activity log screen; warnings | |
| 9 | Insights; commute distance; calendar export; offline | |
| 10 | Events (information strip first) | |
| 11 | Hardening, private repo, real data import | |
| 12 | TestFlight pilot → App Store | |

## 21. Decisions log

- 4 Dec: v1 confirmations accepted; coverage engine, 8-h shifts, three managers, supervisor rule (v1.1).
- 9 Dec: Half-hour starts allowed (engine suggests whole hours); half hours count only for full hours covered; Bar and Restaurant both open 07:00; demand set by the rota builder; publish 2 weeks ahead (sometimes 1); team split Bar/Restaurant to be entered in the app by the user.
- 8 Dec: Real rota reviewed. App standardises rather than copies it. Any contract hours (24/32/40 quick-picks). Fixed-shift and short-shift staff with set times. Teams: Restaurant (Permanent + Casual) and Bar. Managers 40-h contracts, shown IN/OFF/HOLIDAY/timed shift, never counted in cover. Availability deferred; casuals placed by hand. Events remain out but are a priority for later. Test data uses fictional names only.
