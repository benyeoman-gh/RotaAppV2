Phase 3a: Coverage demand grid and coverage engine. Read replit.md and docs/SPEC.md (v1.1) first. Build ONLY what is listed. Keep all existing features working. Requirement IDs: SHIFT-01, SHIFT-02, SHIFT-04, SHIFT-05, COV-01 to COV-08, AREA-02.

1. SETTINGS (add to Admin settings, with these defaults)
shift_length_hours = 8, paid_break_minutes = 30 (information only; the 8 hours are all paid), min_rest_hours = 11, min_days_off_per_week = 2. Latest start time for an area/day = closing time minus shift length (Mon–Sat 15:00, Sun 12:00 with current opening hours).

2. COVERAGE DEMAND (COV-01, COV-02, COV-03)
- Table coverage_demand_default: area_id, weekday, hour (start hour, e.g. 7 = 07:00–08:00), people_needed. One number per opening hour.
- Table coverage_demand_override: area_id, date, hour, people_needed (for a specific week).
- New "Coverage" screen in the Rota tab, for users with build_rota (Managers, Supervisors). Choose area (Bar / Restaurant) and weekday. Show every opening hour as a row with − and + buttons and the number. Buttons: "Copy this day to…" (tick other weekdays) and "Edit a specific week" (creates overrides for that week's dates, starting from the default).
- Management area does not have coverage demand.
- Seed weekly default demand:
  Restaurant Mon–Fri: 07–10 = 3, 10–12 = 3, 12–15 = 7, 15–18 = 3, 18–22 = 7, 22–23 = 3
  Restaurant Sat: 07–10 = 3, 10–12 = 4, 12–15 = 9, 15–18 = 4, 18–22 = 9, 22–23 = 3
  Restaurant Sun: 07–10 = 3, 10–12 = 4, 12–16 = 10, 16–20 = 4
  Bar Mon–Thu: 07–11 = 2, 11–17 = 3, 17–23 = 5
  Bar Fri–Sat: 07–11 = 2, 11–17 = 4, 17–23 = 7
  Bar Sun: 07–11 = 2, 11–17 = 5, 17–20 = 3

3. COVERAGE ENGINE – shift slots (COV-05, COV-06)
Write the engine as a separate, well-commented module on the API server (e.g. server/engine/coverage.ts) with unit tests.
For one area and one date:
- Inputs: demand for each opening hour; opening/closing time; shift length; fixed custom-shift staff already working that area that day (from usual patterns of staff with custom_shifts = true who are not on leave/blocked) – these count as existing cover.
- Algorithm (greedy, gives the fewest 8-hour shifts):
  cover[h] starts from the custom-shift staff.
  For each hour h from opening to closing-1:
    while cover[h] < demand[h]:
      start = min(h, latest_start)
      create a slot from start to start + 8 hours
      add 1 to cover for every hour the slot covers
- Output: list of slots (area, date, start, end), cover per hour, demand per hour, needed_hours (sum of demand), rostered_hours (slots × 8 + custom-shift hours), efficiency = needed ÷ rostered as a percentage, extra (cover − demand where positive) and short (where negative) per hour.
- Table shift_slots: id, rota_week_id, area_id, date, start_time, end_time, source ('engine' or 'manual' or 'custom'), assigned_user_id (null for now), status ('unfilled' for now), reason (text, null for now).
- Table rota_weeks: id, week_start_date (Monday), status ('draft' or 'published').
- Unit tests must include: the worked example (demand 07–09 = 1, 09–11 = 2, 11–12 = 3, 12–16 = 4, 16–23 = 1) which must give exactly 5 slots starting 07:00, 09:00, 11:00, 12:00 and 15:00; a Sunday (latest start 12:00); and a day with a custom-shift person 07:00–13:00 counted as cover.

4. GENERATE SLOTS FOR A WEEK
- In the Rota tab (build_rota users): pick a week (Monday start). Button "Calculate shifts needed" runs the engine for Bar and Restaurant for all 7 days, using overrides where they exist, and saves the slots in a draft rota_week (re-running replaces engine slots in a draft week, but never touches a published week).

5. RESULTS VIEW (COV-07, COV-08)
- Week summary: per area and in total – needed hours, rostered hours, efficiency %, number of slots, and how many slots start at each hour.
- Day view per area: a list of slots (start–end) and a simple bar chart of needed vs covered for each hour, with text labels "Short", "Extra" or "OK" (never colour alone).
- A Manager/Supervisor can change a slot's start time (within 07:00 to latest start) or delete/add a slot; the chart and efficiency update immediately; manually changed slots are marked source = 'manual'.

DO NOT BUILD YET
Assigning people to slots, the rota grid of staff, hours checker, Manager In/Off, publishing to staff, open shifts, notifications, insights. Staff-facing tabs stay as they are.

DONE WHEN
1. I can view and change the demand grid for Bar and Restaurant, copy a day to other days, and create a one-week override.
2. "Calculate shifts needed" creates slots for a whole week in a few seconds.
3. The unit tests pass, including the worked example giving 5 slots at 07, 09, 11, 12 and 15.
4. The day view shows needed vs covered per hour with Short / Extra / OK labels, and the efficiency % is correct.
5. Changing a slot's start time updates the chart and efficiency straight away.
6. docs/BACKLOG.md, docs/DECISIONS.md and docs/TEST-CHECKLIST.md are updated.

Show me your plan first, then build.