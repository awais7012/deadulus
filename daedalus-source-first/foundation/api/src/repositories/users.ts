import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { Pool } from "../db/pool.js";
import type { AuthUser } from "../contracts/records.js";

export class DuplicateEmailError extends Error {}

interface AccountRow {
  id: number;
  email: string;
  password: string;
  role: "admin" | "member";
}

export class UsersRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<AccountRow | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      "SELECT id, email, password, role FROM users WHERE email = ?",
      [email],
    );
    return (rows[0] as AccountRow | undefined) ?? null;
  }

  async create(email: string, passwordHash: string, role: "admin" | "member"): Promise<AuthUser> {
    try {
      const [result] = await this.pool.execute<ResultSetHeader>(
        "INSERT INTO users (email, password, role, created_at) VALUES (?, ?, ?, ?)",
        [email, passwordHash, role, Date.now()],
      );
      return { id: result.insertId, email, role };
    } catch (error) {
      if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
        throw new DuplicateEmailError("email already registered");
      }
      throw error;
    }
  }

  async sessionUser(tokenDigest: string, now: number): Promise<AuthUser | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT u.id, u.email, u.role
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token = ? AND s.expires > ?`,
      [tokenDigest, now],
    );
    return (rows[0] as AuthUser | undefined) ?? null;
  }

  async createSession(tokenDigest: string, userId: number, expires: number): Promise<void> {
    await this.pool.execute("INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)", [
      tokenDigest,
      userId,
      expires,
    ]);
  }

  async deleteSession(tokenDigest: string): Promise<void> {
    await this.pool.execute("DELETE FROM sessions WHERE token = ?", [tokenDigest]);
  }

  async purgeExpired(now: number): Promise<void> {
    await this.pool.execute("DELETE FROM sessions WHERE expires <= ?", [now]);
  }

  async ensureAdmin(email: string, passwordHash: string): Promise<void> {
    const existing = await this.findByEmail(email);
    if (existing) {
      if (existing.role !== "admin") throw new Error("Bootstrap email belongs to an existing member");
      return;
    }
    try {
      await this.create(email, passwordHash, "admin");
    } catch (error) {
      if (!(error instanceof DuplicateEmailError)) throw error;
    }
  }
}
