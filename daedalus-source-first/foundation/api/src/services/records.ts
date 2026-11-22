import type { CreateRecordInput, RecordRow, UpdateRecordInput } from "../contracts/records.js";
import { HttpError } from "../http-error.js";
import type { RecordsRepository } from "../repositories/records.js";

export class RecordsService {
  constructor(private readonly repo: RecordsRepository) {}

  list(): Promise<RecordRow[]> {
    return this.repo.list();
  }

  async get(id: number): Promise<RecordRow> {
    const row = await this.repo.get(id);
    if (!row) throw new HttpError(404, "This entry is unavailable.");
    return row;
  }

  create(input: CreateRecordInput): Promise<RecordRow> {
    return this.repo.create(input);
  }

  async update(id: number, input: UpdateRecordInput): Promise<RecordRow> {
    const row = await this.repo.update(id, input);
    if (!row) throw new HttpError(409, "This entry changed. Reload the list before editing.");
    return row;
  }

  async remove(id: number, revision: number): Promise<void> {
    const removed = await this.repo.remove(id, revision);
    if (!removed) throw new HttpError(409, "This entry changed. Reload the list before removing it.");
  }
}
