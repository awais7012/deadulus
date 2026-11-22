import { Router, type Response } from "express";
import type { Config } from "../config.js";
import { credentialsInput } from "../contracts/records.js";
import { HttpError } from "../http-error.js";
import { DuplicateEmailError, UsersRepository } from "../repositories/users.js";
import { parseSessionCookie } from "../security.js";
import { AuthService } from "../services/auth.js";

const COOKIE = "sid";

function setSession(res: Response, token: string, expires: number, secure: boolean): void {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "strict",
    maxAge: expires - Date.now(),
    path: "/",
  });
}

function clearSession(res: Response, secure: boolean): void {
  res.clearCookie(COOKIE, { httpOnly: true, secure, sameSite: "strict", path: "/" });
}

export function authRoutes(users: UsersRepository, config: Config): Router {
  const auth = new AuthService(users);
  const router = Router();

  router.get("/session", (_req, res) => {
    res.json(res.locals.user ?? null);
  });

  router.post("/login", async (req, res) => {
    const parsed = credentialsInput.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Enter a valid email and a password of at least eight characters.");
    }
    const session = await auth.login(parsed.data.email, parsed.data.password);
    if (!session) throw new HttpError(401, "Email or password did not match.");
    setSession(res, session.token, session.expires, config.secureCookies);
    res.json(session.user);
  });

  router.post("/register", async (req, res) => {
    const parsed = credentialsInput.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Enter a valid email and a password of at least eight characters.");
    }
    try {
      const session = await auth.register(parsed.data.email, parsed.data.password);
      setSession(res, session.token, session.expires, config.secureCookies);
      res.status(201).json(session.user);
    } catch (error) {
      if (error instanceof DuplicateEmailError) {
        throw new HttpError(409, "This email is already registered.");
      }
      throw error;
    }
  });

  router.post("/logout", async (req, res) => {
    await auth.logout(parseSessionCookie(req.get("cookie")));
    clearSession(res, config.secureCookies);
    res.json(null);
  });

  return router;
}
