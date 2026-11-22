import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { Pool } from "../db/pool.js";
import type { CreateRecordInput, RecordRow, UpdateRecordInput } from "../contracts/records.js";

export class RecordsRepository {
  constructor(private readonly pool: Pool) {}

  async list(): Promise<RecordRow[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>("SELECT * FROM records ORDER BY id");
    return rows as RecordRow[];
  }

  async get(id: number): Promise<RecordRow | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>("SELECT * FROM records WHERE id = ?", [id]);
    return (rows[0] as RecordRow | undefined) ?? null;
  }

  async create(input: CreateRecordInput): Promise<RecordRow> {
    const now = Date.now();
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO records (title, description, category, revision, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)`,
      [input.title, input.description, input.category, now, now],
    );
    const row = await this.get(result.insertId);
    if (!row) throw new Error("Record insert did not return a row");
    return row;
  }

  async update(id: number, input: UpdateRecordInput): Promise<RecordRow | null> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE records
         SET title = ?, description = ?, category = ?, revision = revision + 1, updated_at = ?
       WHERE id = ? AND revision = ?`,
      [input.title, input.description, input.category, Date.now(), id, input.revision],
    );
    if (result.affectedRows === 0) return null;
    return this.get(id);
  }

  async remove(id: number, revision: number): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      "DELETE FROM records WHERE id = ? AND revision = ?",
      [id, revision],
    );
    return result.affectedRows > 0;
  }

  async count(): Promise<number> {
    const [rows] = await this.pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM records");
    return Number((rows[0] as { n: number }).n);
  }

  async seed(items: CreateRecordInput[]): Promise<number> {
    if (items.length === 0) return 0;
    const now = Date.now();
    const rows = items.map((item) => [item.title, item.description, item.category, 1, now, now]);
    const [result] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO records (title, description, category, revision, created_at, updated_at)
       VALUES ?`,
      [rows],
    );
    return result.affectedRows;
  }
}
