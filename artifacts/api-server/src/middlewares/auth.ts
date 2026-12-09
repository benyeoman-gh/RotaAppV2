import { and, eq, gt } from "drizzle-orm";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { db, authSessionsTable } from "@workspace/db";
import { hashSessionToken } from "../lib/passwords";
import { loadAuthContext, type AuthContext } from "../lib/records";

export const authMiddleware: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    res.locals.authContext = null;
    const authorization = req.header("authorization");
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) {
      next();
      return;
    }

    const [session] = await db
      .select({ userId: authSessionsTable.userId })
      .from(authSessionsTable)
      .where(
        and(
          eq(authSessionsTable.tokenHash, hashSessionToken(token)),
          gt(authSessionsTable.expiresAt, new Date()),
        ),
      );

    if (session) {
      res.locals.authContext = await loadAuthContext(session.userId);
    }
    next();
  } catch (error) {
    next(error);
  }
};

export function requireAuthenticated(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!res.locals.authContext) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}

export function requirePermission(permissionId: string): RequestHandler {
  return (req, res, next): void => {
    const authContext = res.locals.authContext as AuthContext | null;
    if (!authContext) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!authContext.permissions.includes(permissionId)) {
      res.status(403).json({ error: "Permission denied" });
      return;
    }
    next();
  };
}

export function requireAnyPermission(permissionIds: string[]): RequestHandler {
  if (permissionIds.length === 0) {
    throw new Error("At least one permission is required.");
  }
  return (_req, res, next): void => {
    const authContext = res.locals.authContext as AuthContext | null;
    if (!authContext) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!permissionIds.some((permissionId) => authContext.permissions.includes(permissionId))) {
      res.status(403).json({ error: "Permission denied" });
      return;
    }
    next();
  };
}

export function getAuthContext(res: Response): AuthContext | null {
  return (res.locals.authContext as AuthContext | null) ?? null;
}
