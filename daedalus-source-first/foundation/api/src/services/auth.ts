import type { AuthUser } from "../contracts/records.js";
import type { UsersRepository } from "../repositories/users.js";
import { digestToken, hashPassword, newToken, verifyPassword } from "../security.js";

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export interface Session {
  user: AuthUser;
  token: string;
  expires: number;
}

export class AuthService {
  constructor(private readonly users: UsersRepository) {}

  private async issue(user: AuthUser): Promise<Session> {
    const token = newToken();
    const expires = Date.now() + SESSION_TTL_MS;
    await this.users.purgeExpired(Date.now());
    await this.users.createSession(digestToken(token), user.id, expires);
    return { user, token, expires };
  }

  async login(email: string, password: string): Promise<Session | null> {
    const account = await this.users.findByEmail(email);
    if (!account || !verifyPassword(password, account.password)) return null;
    return this.issue({ id: account.id, email: account.email, role: account.role });
  }

  async register(email: string, password: string): Promise<Session> {
    const user = await this.users.create(email, hashPassword(password), "member");
    return this.issue(user);
  }

  async current(token: string): Promise<AuthUser | null> {
    if (!token) return null;
    return this.users.sessionUser(digestToken(token), Date.now());
  }

  async logout(token: string): Promise<void> {
    if (token) await this.users.deleteSession(digestToken(token));
  }
}
