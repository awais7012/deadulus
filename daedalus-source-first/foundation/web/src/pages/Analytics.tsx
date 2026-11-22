// Controller-authored page: fetches real Express/MySQL data and renders the verified dashboard.
// The component itself stays presentational; loading / empty / error / retry live here.
import { useCallback, useEffect, useState } from "react";
import { GlassyDashboard, type DashboardData } from "@/components/blocks/glassy-dashboard/glassy-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { buildDashboardData, parseMetrics } from "@/lib/dashboard-data";

type State = "loading" | "ready" | "empty" | "error";

export function AnalyticsPage() {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    setError(null);
    try {
      const [metricsRaw, products, records] = await Promise.all([api.metrics(), api.products(), api.list()]);
      if (records.length === 0) {
        setData(null);
        setState("empty");
        return;
      }
      setData(buildDashboardData(parseMetrics(metricsRaw), products, records));
      setState("ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The analytics source is unavailable");
      setState("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === "loading") {
    return (
      <div data-state="loading" className="grid min-h-svh place-items-center bg-background p-8">
        <div className="w-full max-w-3xl space-y-4">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-64 w-full" />
          <p className="text-sm text-muted-foreground">Loading records from Express / MySQL…</p>
        </div>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div data-state="error" className="grid min-h-svh place-items-center bg-background p-8">
        <div className="w-full max-w-xl space-y-4 text-center">
          <h1 className="text-2xl font-semibold">The dashboard source is unavailable</h1>
          <p role="alert" className="text-sm text-destructive">{error ?? "Unknown error"}</p>
          <Button onClick={() => void load()}>Retry</Button>
        </div>
      </div>
    );
  }

  if (state === "empty" || !data) {
    return (
      <div data-state="empty" className="grid min-h-svh place-items-center bg-background p-8">
        <div className="w-full max-w-xl space-y-4 text-center">
          <h1 className="text-2xl font-semibold">No records yet</h1>
          <p className="text-sm text-muted-foreground">
            The dashboard is connected, but the records table is empty. Add a record and reload.
          </p>
          <Button onClick={() => void load()}>Reload</Button>
        </div>
      </div>
    );
  }

  return (
    <div data-state="ready">
      <GlassyDashboard data={data} workspaceName="Foundry" />
    </div>
  );
}
