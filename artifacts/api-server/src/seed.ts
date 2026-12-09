import { eq } from "drizzle-orm";
import {
  areasTable,
  coverageDemandDefaultTable,
  db,
  openingHoursTable,
  permissionsTable,
  rolePermissionsTable,
  rolesTable,
  settingsTable,
  setShiftsTable,
  staffAreaApprovalsTable,
  staffProfilesTable,
  usualPatternsTable,
  userRolesTable,
  usersTable,
  pool,
} from "@workspace/db";
import { hashPassword } from "./lib/passwords";
import { logger } from "./lib/logger";

if (process.env.NODE_ENV === "production") {
  throw new Error("Test accounts cannot be seeded in production.");
}

const TEST_PASSWORD = "RotaTest!2026";

const roleDefinitions = [
  { id: "administrator", name: "Administrator" },
  { id: "manager", name: "Manager" },
  { id: "supervisor", name: "Supervisor" },
  { id: "staff", name: "Staff" },
];

const permissionDefinitions = [
  ["manage_users", "Manage users", "View and manage staff accounts."],
  ["manage_roles", "Manage roles", "Assign roles and manage role permissions."],
  ["manage_settings", "Manage settings", "Edit club settings and opening hours."],
  ["manage_areas", "Manage areas", "Add, rename, and retire club areas."],
  ["build_rota", "Build rota", "Build staff rota schedules."],
  ["publish_rota", "Publish rota", "Publish rota schedules."],
  ["approve_shift_applications", "Approve shift applications", "Review applications for open shifts."],
  ["approve_swaps", "Approve swaps", "Review shift swap requests."],
  ["approve_hours_requests", "Approve hours requests", "Review additional hours requests."],
  ["record_actual_times", "Record actual times", "Record the actual start and finish of work."],
  ["manage_contracts", "Manage contracts", "Manage staff contract terms."],
  ["manage_staff_areas", "Manage staff areas", "Manage staff area approvals."],
  ["approve_leave", "Approve leave", "Review staff leave requests."],
  ["override_hours_cap", "Override hours cap", "Override weekly hours limits."],
  ["view_activity_log", "View activity log", "View the administrative activity history."],
  ["manage_cover", "Manage cover", "Manage cover for unfilled work."],
  ["manage_rota_settings", "Manage rota settings", "Manage rota-specific operating settings."],
  ["view_addresses", "View staff addresses", "View another staff member's address."],
  ["decide_withdrawals", "Decide withdrawals", "Decide shift withdrawal requests."],
  ["view_insights_all", "View all insights", "View club-wide staff insights."],
  ["view_rota", "View rota", "View published rota information."],
  ["view_own_shifts", "View own shifts", "View personal shift information."],
  ["apply_for_shifts", "Apply for shifts", "Apply for available shifts."],
  ["request_swaps", "Request swaps", "Request a shift swap."],
  ["report_sickness", "Report sickness", "Report sickness-related absence."],
  ["request_leave", "Request leave", "Request time away from work."],
  ["edit_own_contact_details", "Edit own contact details", "Edit permitted contact fields on one's own profile."],
  ["view_own_insights", "View own insights", "View personal staff insights."],
] as const;

const rolePermissionIds: Record<string, string[]> = {
  administrator: permissionDefinitions.map(([id]) => id),
  manager: [
    "build_rota",
    "publish_rota",
    "approve_shift_applications",
    "approve_swaps",
    "approve_hours_requests",
    "record_actual_times",
    "manage_contracts",
    "manage_staff_areas",
    "approve_leave",
    "override_hours_cap",
    "view_activity_log",
    "manage_cover",
    "manage_rota_settings",
    "view_addresses",
    "decide_withdrawals",
    "view_insights_all",
  ],
  supervisor: [
    "build_rota",
    "publish_rota",
    "approve_shift_applications",
    "approve_swaps",
    "approve_hours_requests",
    "record_actual_times",
    "view_insights_all",
  ],
  staff: [
    "view_rota",
    "view_own_shifts",
    "apply_for_shifts",
    "request_swaps",
    "report_sickness",
    "request_leave",
    "edit_own_contact_details",
    "view_own_insights",
  ],
};

type ContractType = "contracted" | "casual";
interface SeedAccount {
  email: string;
  fullName: string;
  roleIds: string[];
  contractType: ContractType;
  contractedHoursPerWeek: number | null;
  overtimeEntitled: boolean;
  phoneSuffix: string;
  areas: string[];
  homeArea: string | null;
  shiftType: "standard" | "fixed" | "short";
}

const seedAccounts: SeedAccount[] = [
  {
    email: "admin@phylliscourt.test",
    fullName: "Alex Administrator",
    roleIds: ["administrator"],
    contractType: "contracted",
    contractedHoursPerWeek: 40,
    overtimeEntitled: true,
    phoneSuffix: "001",
    areas: ["Management"],
    homeArea: null,
    shiftType: "standard",
  },
  {
    email: "manager@phylliscourt.test",
    fullName: "Morgan Manager",
    roleIds: ["manager", "staff"],
    contractType: "contracted",
    contractedHoursPerWeek: 40,
    overtimeEntitled: false,
    phoneSuffix: "002",
    areas: ["Restaurant", "Management"],
    homeArea: "Restaurant",
    shiftType: "standard",
  },
  {
    email: "supervisor1@phylliscourt.test",
    fullName: "Taylor Supervisor",
    roleIds: ["supervisor"],
    contractType: "contracted",
    contractedHoursPerWeek: 40,
    overtimeEntitled: true,
    phoneSuffix: "003",
    areas: ["Bar", "Management"],
    homeArea: "Bar",
    shiftType: "standard",
  },
  {
    email: "supervisor2@phylliscourt.test",
    fullName: "Jordan Supervisor",
    roleIds: ["supervisor"],
    contractType: "contracted",
    contractedHoursPerWeek: 40,
    overtimeEntitled: true,
    phoneSuffix: "004",
    areas: ["Restaurant", "Management"],
    homeArea: "Restaurant",
    shiftType: "standard",
  },
  ...[10, 20, 24, 30].map((hours, index) => ({
    email: `contracted${index + 1}@phylliscourt.test`,
    fullName: `Staff Contracted ${hours}`,
    roleIds: ["staff"],
    contractType: "contracted" as const,
    contractedHoursPerWeek: hours,
    overtimeEntitled: true,
    phoneSuffix: `10${index}`,
    areas: index === 0
      ? ["Bar", "Restaurant"]
      : index % 2 === 0
        ? ["Bar"]
        : ["Restaurant"],
    homeArea: index === 2 ? "Bar" : "Restaurant",
    shiftType: index === 0 ? "short" as const : index === 3 ? "fixed" as const : "standard" as const,
  })),
  ...[1, 2, 3, 4].map((number, index) => ({
    email: `casual${number}@phylliscourt.test`,
    fullName: `Staff Casual ${number}`,
    roleIds: ["staff"],
    contractType: "casual" as const,
    contractedHoursPerWeek: null,
    overtimeEntitled: false,
    phoneSuffix: `20${index}`,
    areas: index % 2 === 0 ? ["Restaurant"] : ["Bar"],
    homeArea: index % 2 === 0 ? "Restaurant" : "Bar",
    shiftType: "standard" as const,
  })),
];

const settings = {
  weeklyHoursCap: 40,
  withdrawalNoticeHours: 48,
  autoSelectHours: 48,
  urgentShiftHours: 24,
  contractedFirstPriority: false,
  contractedHoursPresets: [24, 32, 40],
  weekStarts: "Monday",
  shiftLengthHours: 8,
  paidBreakMinutes: 30,
  minRestHours: 11,
  minDaysOffPerWeek: 2,
};

const demandProfiles = {
  restaurantWeekday: [
    { start: 7, end: 10, people: 3 },
    { start: 10, end: 12, people: 3 },
    { start: 12, end: 15, people: 7 },
    { start: 15, end: 18, people: 3 },
    { start: 18, end: 22, people: 7 },
    { start: 22, end: 23, people: 3 },
  ],
  restaurantSaturday: [
    { start: 7, end: 10, people: 3 },
    { start: 10, end: 12, people: 4 },
    { start: 12, end: 15, people: 9 },
    { start: 15, end: 18, people: 4 },
    { start: 18, end: 22, people: 9 },
    { start: 22, end: 23, people: 3 },
  ],
  restaurantSunday: [
    { start: 7, end: 10, people: 3 },
    { start: 10, end: 12, people: 4 },
    { start: 12, end: 16, people: 10 },
    { start: 16, end: 20, people: 4 },
  ],
  barMonThu: [
    { start: 7, end: 11, people: 2 },
    { start: 11, end: 17, people: 3 },
    { start: 17, end: 23, people: 5 },
  ],
  barFriSat: [
    { start: 7, end: 11, people: 2 },
    { start: 11, end: 17, people: 4 },
    { start: 17, end: 23, people: 7 },
  ],
  barSunday: [
    { start: 7, end: 11, people: 2 },
    { start: 11, end: 17, people: 5 },
    { start: 17, end: 20, people: 3 },
  ],
};

async function seed(): Promise<void> {
  const accountIds = new Map<string, string>();
  const areaIds = new Map<string, string>();

  await db.transaction(async (tx) => {
    for (const role of roleDefinitions) {
      await tx
        .insert(rolesTable)
        .values(role)
        .onConflictDoNothing({ target: rolesTable.id });
    }

    for (const [id, name, description] of permissionDefinitions) {
      await tx
        .insert(permissionsTable)
        .values({ id, name, description })
        .onConflictDoNothing({ target: permissionsTable.id });
    }

    for (const [roleId, permissionIds] of Object.entries(rolePermissionIds)) {
      const existing = await tx
        .select({ permissionId: rolePermissionsTable.permissionId })
        .from(rolePermissionsTable)
        .where(eq(rolePermissionsTable.roleId, roleId));
      const existingIds = new Set(existing.map((row) => row.permissionId));
      const missingIds = permissionIds.filter((id) => !existingIds.has(id));
      if (missingIds.length > 0) {
        await tx
          .insert(rolePermissionsTable)
          .values(
            missingIds.map((permissionId) => ({ roleId, permissionId })),
          )
          .onConflictDoNothing();
      }
    }

    for (const [id, name] of [
      ["area-bar", "Bar"],
      ["area-restaurant", "Restaurant"],
      ["area-management", "Management"],
    ]) {
      await tx
        .insert(areasTable)
        .values({ id, name })
        .onConflictDoNothing();
      areaIds.set(name, id);
    }

    for (const account of seedAccounts) {
      const passwordHash = await hashPassword(TEST_PASSWORD);
      await tx
        .insert(usersTable)
        .values({
          email: account.email,
          passwordHash,
          active: true,
        })
        .onConflictDoUpdate({
          target: usersTable.email,
          set: { passwordHash, active: true },
        });

      const [user] = await tx
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, account.email));
      if (!user) {
        throw new Error(`Unable to seed test user ${account.email}`);
      }
      accountIds.set(account.email, user.id);

      await tx
        .insert(staffProfilesTable)
        .values({
          userId: user.id,
          fullName: account.fullName,
          phone: `07700 900${account.phoneSuffix}`,
          postcode: "ZZ1 1ZZ",
          address: "1 Example Street, Testville",
          emergencyContactName: "Example Contact",
          emergencyContactPhone: "07700 900099",
          under18: false,
          contractType: account.contractType,
          contractedHoursPerWeek: account.contractedHoursPerWeek,
          overtimeEntitled: account.overtimeEntitled,
          homeAreaId: account.homeArea
            ? areaIds.get(account.homeArea) ?? null
            : null,
          shiftType: account.shiftType,
        })
        .onConflictDoNothing({ target: staffProfilesTable.userId });
      if (account.homeArea) {
        const [profile] = await tx
          .select({
            homeAreaId: staffProfilesTable.homeAreaId,
            shiftType: staffProfilesTable.shiftType,
          })
          .from(staffProfilesTable)
          .where(eq(staffProfilesTable.userId, user.id));
        if (profile?.homeAreaId == null) {
          await tx
            .update(staffProfilesTable)
            .set({
              homeAreaId: areaIds.get(account.homeArea),
              shiftType: account.shiftType,
            })
            .where(eq(staffProfilesTable.userId, user.id));
        }
      }
      if (account.roleIds.includes("manager")) {
        await tx
          .update(staffProfilesTable)
          .set({
            contractType: "contracted",
            contractedHoursPerWeek: 40,
            overtimeEntitled: false,
          })
          .where(eq(staffProfilesTable.userId, user.id));
      }

      for (const roleId of account.roleIds) {
        await tx
          .insert(userRolesTable)
          .values({ userId: user.id, roleId })
          .onConflictDoNothing();
      }
      for (const areaName of account.areas) {
        const areaId = areaIds.get(areaName);
        if (!areaId) throw new Error(`Unknown seeded area: ${areaName}`);
        await tx
          .insert(staffAreaApprovalsTable)
          .values({ userId: user.id, areaId })
          .onConflictDoNothing();
      }
    }

    const patternFixtures = [
      { email: "supervisor1@phylliscourt.test", days: [1, 2, 3, 4, 5], startTime: "07:00", area: "Bar" },
      { email: "supervisor2@phylliscourt.test", days: [1, 2, 3, 4, 5], startTime: "09:00", area: "Restaurant" },
      { email: "contracted2@phylliscourt.test", days: [1, 3], startTime: "07:00", area: "Restaurant" },
      { email: "contracted3@phylliscourt.test", days: [2, 4, 6], startTime: "08:00", area: "Bar" },
    ];
    for (const fixture of patternFixtures) {
      const userId = accountIds.get(fixture.email);
      const areaId = areaIds.get(fixture.area);
      if (!userId || !areaId) throw new Error(`Missing pattern fixture account ${fixture.email}`);
      await tx
        .insert(usualPatternsTable)
        .values(
          fixture.days.map((weekday) => ({
            userId,
            weekday,
            startTime: fixture.startTime,
            areaId,
          })),
        )
        .onConflictDoNothing();
    }

    const setShiftFixtures = [
      ...[1, 3, 4, 5].map((weekday) => ({
        email: "contracted4@phylliscourt.test",
        weekday,
        startTime: "08:00",
        endTime: "13:00",
        area: "Restaurant",
      })),
      ...[6, 7].map((weekday) => ({
        email: "contracted1@phylliscourt.test",
        weekday,
        startTime: "12:00",
        endTime: "16:00",
        area: "Restaurant",
      })),
    ];
    for (const fixture of setShiftFixtures) {
      const userId = accountIds.get(fixture.email);
      const areaId = areaIds.get(fixture.area);
      if (!userId || !areaId) throw new Error(`Missing set-shift fixture account ${fixture.email}`);
      await tx
        .insert(setShiftsTable)
        .values({
          userId,
          weekday: fixture.weekday,
          startTime: fixture.startTime,
          endTime: fixture.endTime,
          areaId,
        })
        .onConflictDoNothing();
    }

    for (const areaId of areaIds.values()) {
      for (let weekday = 1; weekday <= 7; weekday += 1) {
        const isSunday = weekday === 7;
        await tx
          .insert(openingHoursTable)
          .values({
            areaId,
            weekday,
            opensAt: "07:00",
            closesAt: isSunday ? "20:00" : "23:00",
            closed: false,
          })
          .onConflictDoNothing();
      }
    }

    const coverageDemandRows: Array<{
      areaId: string;
      weekday: number;
      hour: number;
      peopleNeeded: number;
    }> = [];
    for (let weekday = 1; weekday <= 7; weekday += 1) {
      const restaurantProfile =
        weekday === 7
          ? demandProfiles.restaurantSunday
          : weekday === 6
            ? demandProfiles.restaurantSaturday
            : demandProfiles.restaurantWeekday;
      const barProfile =
        weekday === 7
          ? demandProfiles.barSunday
          : weekday >= 5
            ? demandProfiles.barFriSat
            : demandProfiles.barMonThu;
      for (const [areaName, profile] of [
        ["Restaurant", restaurantProfile],
        ["Bar", barProfile],
      ] as const) {
        const areaId = areaIds.get(areaName);
        if (!areaId) throw new Error(`Missing seeded area ${areaName}`);
        const closingHour = weekday === 7 ? 20 : 23;
        for (let hour = 7; hour < closingHour; hour += 1) {
          const profileRow = profile.find(
            (row) => hour >= row.start && hour < row.end,
          );
          coverageDemandRows.push({
            areaId,
            weekday,
            hour,
            peopleNeeded: profileRow?.people ?? 0,
          });
        }
      }
    }
    await tx
      .insert(coverageDemandDefaultTable)
      .values(coverageDemandRows)
      .onConflictDoNothing();

    for (const [key, value] of Object.entries(settings)) {
      const [existing] = await tx
        .select({ value: settingsTable.value })
        .from(settingsTable)
        .where(eq(settingsTable.key, key));
      if (
        key === "contractedHoursPresets" &&
        JSON.stringify(existing?.value) === JSON.stringify([10, 20, 30, 40])
      ) {
        await tx
          .update(settingsTable)
          .set({ value })
          .where(eq(settingsTable.key, key));
        continue;
      }
      await tx
        .insert(settingsTable)
        .values({ key, value })
        .onConflictDoNothing({ target: settingsTable.key });
    }
  });

  logger.info(
    { accountCount: accountIds.size, areaCount: areaIds.size },
    "Rota app V2 test data seeded",
  );
}

try {
  await seed();
} catch (error) {
  logger.error({ err: error }, "Failed to seed Rota app V2 test data");
  process.exitCode = 1;
} finally {
  await pool.end();
}
