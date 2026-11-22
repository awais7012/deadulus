import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { useSite } from "@/lib/site";
import type { RecordRow } from "@/lib/types";

export function Browse() {
  const { site } = useSite();
  const [records, setRecords] = useState<RecordRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    api
      .list()
      .then((rows) => active && setRecords(rows))
      .catch((cause: unknown) =>
        active && setError(cause instanceof Error ? cause.message : "Failed to load records"),
      );
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const all = records ?? [];
    if (!needle) return all;
    return all.filter((row) =>
      `${row.title} ${row.description} ${row.category}`.toLowerCase().includes(needle),
    );
  }, [records, query]);

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          {site?.headline ?? "Studio records"}
        </h1>
        {site && <p className="max-w-2xl text-muted-foreground">{site.description}</p>}
      </div>

      <div className="flex items-center gap-3">
        <Input
          type="search"
          aria-label="Search records"
          placeholder="Search records"
          className="max-w-sm"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Badge variant="secondary">
          {visible.length} of {records?.length ?? 0}
        </Badge>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Could not load records</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {records === null && !error && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-36 w-full" />
          ))}
        </div>
      )}

      {records !== null && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((record) => (
            <li key={record.id}>
              <article aria-label={record.title}>
                <Card className="h-full">
                  <CardHeader className="space-y-3">
                    <Badge variant="outline" className="w-fit">
                      {record.category}
                    </Badge>
                    <CardTitle className="text-lg">
                      <Link to={`/records/${record.id}`} className="hover:underline">
                        {record.title}
                      </Link>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{record.description}</CardDescription>
                  </CardContent>
                </Card>
              </article>
            </li>
          ))}
          {visible.length === 0 && (
            <li className="text-muted-foreground">No records match “{query}”.</li>
          )}
        </ul>
      )}
    </section>
  );
}
