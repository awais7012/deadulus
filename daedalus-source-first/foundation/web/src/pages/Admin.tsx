import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, api } from "@/lib/api";
import { useSession } from "@/lib/session";
import type { RecordInput, RecordRow } from "@/lib/types";

const EMPTY: RecordInput = { title: "", description: "", category: "" };

export function Admin() {
  const { user, loading } = useSession();
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [draft, setDraft] = useState<RecordInput>(EMPTY);
  const [editing, setEditing] = useState<RecordRow | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecords(await api.list());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load records");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <p className="text-muted-foreground">Loading…</p>;

  if (!user || user.role !== "admin") {
    return (
      <Alert>
        <AlertTitle>Administrator access required</AlertTitle>
        <AlertDescription>
          Sign in with an administrator account to manage records.
        </AlertDescription>
      </Alert>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (editing) {
        await api.update(editing.id, { ...draft, revision: editing.revision });
        setMessage(`Updated “${draft.title}”.`);
      } else {
        await api.create(draft);
        setMessage(`Created “${draft.title}”.`);
      }
      setDraft(EMPTY);
      setEditing(null);
      await load();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setError("This entry changed elsewhere. Reload the list and try again.");
      } else {
        setError(cause instanceof Error ? cause.message : "Save failed");
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(record: RecordRow) {
    setError(null);
    setMessage(null);
    try {
      await api.remove(record.id, record.revision);
      setMessage(`Deleted “${record.title}”.`);
      setConfirmId(null);
      await load();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        setError("This entry changed elsewhere. Reload before deleting.");
      } else {
        setError(cause instanceof Error ? cause.message : "Delete failed");
      }
    }
  }

  function startEdit(record: RecordRow) {
    setEditing(record);
    setConfirmId(null);
    setDraft({ title: record.title, description: record.description, category: record.category });
    setMessage(null);
    setError(null);
  }

  return (
    <section className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Manage records</h1>
        <p className="text-muted-foreground">
          Create, edit and delete the studio records stored in MySQL.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Action failed</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {message && (
        <Alert>
          <AlertTitle>Done</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{editing ? `Edit “${editing.title}”` : "New record"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={submit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={draft.title}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  required
                  maxLength={160}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  value={draft.category}
                  onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                  required
                  maxLength={80}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                rows={3}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                required
                maxLength={5000}
              />
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={busy}>
                {editing ? "Save" : "Create"}
              </Button>
              {editing && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditing(null);
                    setDraft(EMPTY);
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{records.length} records</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Revision</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className="font-medium">{record.title}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{record.category}</Badge>
                  </TableCell>
                  <TableCell className="tabular-nums">{record.revision}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => startEdit(record)}>
                        Edit
                      </Button>
                      {confirmId === record.id ? (
                        <>
                          <Button variant="destructive" size="sm" onClick={() => void remove(record)}>
                            Confirm delete
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setConfirmId(null)}>
                            Keep
                          </Button>
                        </>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => setConfirmId(record.id)}>
                          Delete
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  );
}
