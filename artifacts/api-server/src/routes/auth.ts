import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  GetCurrentUserResponse,
  LoginBody,
  LoginResponse,
  LogoutResponse,
} from "@workspace/api-zod";
import {
  activityLogTable,
  authSessionsTable,
  db,
  staffProfilesTable,
  usersTable,
} from "@workspace/db";
import {
  createSessionToken,
  hashSessionToken,
  verifyPassword,
} from "../lib/passwords";
import { getAuthContext, requireAuthenticated } from "../middlewares/auth";
import { loadAuthContext } from "../lib/records";

const router: IRouter = Router();
const DUMMY_PASSWORD_HASH = `${"0".repeat(32)}:${"0".repeat(128)}`;
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const [user] = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      passwordHash: usersTable.passwordHash,
      active: usersTable.active,
      fullName: staffProfilesTable.fullName,
    })
    .from(usersTable)
    .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
    .where(eq(usersTable.email, email));

  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );
  if (!user || !user.active || !passwordMatches) {
    res.status(401).json({ error: "Email or password is incorrect" });
    return;
  }

  const authUser = await loadAuthContext(user.id);
  if (!authUser) {
    res.status(401).json({ error: "This account is not ready to sign in" });
    return;
  }

  const token = createSessionToken();
  const tokenHash = hashSessionToken(token);
  await db.transaction(async (tx) => {
    await tx.insert(authSessionsTable).values({
      tokenHash,
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_DURATION_MS),
    });
    await tx.insert(activityLogTable).values({
      actorId: user.id,
      action: "login",
      recordType: "user",
      recordId: user.id,
      afterDetails: { email: user.email },
    });
  });

  req.log.info({ userId: user.id }, "User signed in");
  res.json(LoginResponse.parse({ token, user: authUser }));
});

router.get("/auth/me", requireAuthenticated, (_req, res): void => {
  res.json(GetCurrentUserResponse.parse(getAuthContext(res)));
});

router.post("/auth/logout", requireAuthenticated, async (req, res): Promise<void> => {
  const token = req.header("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (token) {
    await db
      .delete(authSessionsTable)
      .where(eq(authSessionsTable.tokenHash, hashSessionToken(token)));
  }
  res.json(LogoutResponse.parse({ success: true }));
});

export default router;
