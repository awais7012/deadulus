import type { NextFunction, Request, Response } from "express";
import type { AuthUser } from "./contracts/records.js";
import { HttpError } from "./http-error.js";
import type { UsersRepository } from "./repositories/users.js";
import { digestToken, parseSessionCookie } from "./security.js";

export function apiHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  next();
}

export function requireSiteRequest(req: Request, _res: Response, next: NextFunction): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }
  if (req.get("x-site-request") !== "1") {
    next(new HttpError(403, "This action requires the site form."));
    return;
  }
  next();
}

export function attachUser(users: UsersRepository) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const token = parseSessionCookie(req.get("cookie"));
    if (!token) {
      res.locals.user = null;
      next();
      return;
    }
    users
      .sessionUser(digestToken(token), Date.now())
      .then((user) => {
        res.locals.user = user;
        next();
      })
      .catch(next);
  };
}

export function requireAuth(_req: Request, res: Response, next: NextFunction): void {
  const user = res.locals.user as AuthUser | null;
  if (!user) {
    next(new HttpError(401, "Sign in to continue."));
    return;
  }
  next();
}

export function requireAdmin(_req: Request, res: Response, next: NextFunction): void {
  const user = res.locals.user as AuthUser | null;
  if (!user) {
    next(new HttpError(401, "Administrator access required."));
    return;
  }
  if (user.role !== "admin") {
    next(new HttpError(403, "Administrator access required."));
    return;
  }
  next();
}

export function notFoundApi(_req: Request, _res: Response, next: NextFunction): void {
  next(new HttpError(404, "Unknown API route."));
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const status = (error as { status?: number }).status;
  if (status === 400 || status === 413) {
    res.status(status).json({ error: "Invalid request body." });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "The server could not complete this request." });
}
