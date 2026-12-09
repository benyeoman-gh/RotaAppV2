import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import type { AuthContext } from "../lib/records";
import adminClubRouter from "./admin-club";
import { createRotaRouter } from "./rota";

const settings = {
  weeklyHoursCap: 40,
  contractedHoursPresets: [24, 32, 40],
  shiftLengthHours: 8,
  paidBreakMinutes: 30,
  minRestHours: 11,
  minDaysOffPerWeek: 2,
};

const users: Record<string, AuthContext> = {
  manager: {
    id: "manager",
    email: "manager@example.test",
    fullName: "Test Manager",
    roles: ["Manager"],
    permissions: ["build_rota"],
  },
  supervisor: {
    id: "supervisor",
    email: "supervisor@example.test",
    fullName: "Test Supervisor",
    roles: ["Supervisor"],
    permissions: ["build_rota"],
  },
  staffViewer: {
    id: "staff-viewer",
    email: "staff-viewer@example.test",
    fullName: "Test Staff Viewer",
    roles: ["Staff"],
    permissions: ["view_rota"],
  },
  staffWithoutRota: {
    id: "staff-without-rota",
    email: "staff-no-rota@example.test",
    fullName: "Test Staff Without Rota",
    roles: ["Staff"],
    permissions: ["edit_own_contact_details"],
  },
};

test("rota settings access is separate from administrator settings", async () => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const testUser = req.header("x-test-user");
    res.locals.authContext = testUser ? users[testUser] ?? null : null;
    next();
  });
  app.use(createRotaRouter(async () => settings));
  app.use(adminClubRouter);

  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("The test server did not receive a TCP address.");
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const getAs = (user: string, path: string) =>
    fetch(`${baseUrl}${path}`, { headers: { "x-test-user": user } });

  try {
    for (const user of ["manager", "supervisor", "staffViewer"]) {
      const response = await getAs(user, "/rota/settings");
      assert.equal(response.status, 200, `${user} should read rota settings`);
      assert.deepEqual(await response.json(), settings);
    }

    const restrictedStaff = await getAs("staffWithoutRota", "/rota/settings");
    assert.equal(restrictedStaff.status, 403);

    const managerAdminSettings = await getAs("manager", "/admin/settings");
    assert.equal(managerAdminSettings.status, 403);

    const managerAdminUpdate = await fetch(`${baseUrl}/admin/settings`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        "x-test-user": "manager",
      },
      body: JSON.stringify(settings),
    });
    assert.equal(managerAdminUpdate.status, 403);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
