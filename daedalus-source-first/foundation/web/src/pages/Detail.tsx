import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { RecordRow } from "@/lib/types";

export function Detail() {
  const { id } = useParams();
  const [record, setRecord] = useState<RecordRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const numeric = Number(id);
    if (!Number.isInteger(numeric) || numeric <= 0) {
      setError("Invalid record id.");
      return;
    }
    let active = true;
    api
      .get(numeric)
      .then((row) => active && setRecord(row))
      .catch((cause: unknown) =>
        active && setError(cause instanceof Error ? cause.message : "Failed to load record"),
      );
    return () => {
      active = false;
    };
  }, [id]);

  if (error) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">This entry is unavailable.</h1>
        <p className="text-muted-foreground">{error}</p>
        <Button asChild variant="outline">
          <Link to="/">Back to records</Link>
        </Button>
      </div>
    );
  }

  if (!record) return <p className="text-muted-foreground">Loading…</p>;

  return (
    <article className="space-y-6">
      <Button asChild variant="link" className="px-0">
        <Link to="/">← Back to records</Link>
      </Button>
      <div className="space-y-2">
        <Badge variant="outline" className="w-fit">
          {record.category}
        </Badge>
        <h1 className="text-3xl font-semibold tracking-tight">{record.title}</h1>
      </div>
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground">{record.description}</p>
        </CardContent>
      </Card>
    </article>
  );
}
