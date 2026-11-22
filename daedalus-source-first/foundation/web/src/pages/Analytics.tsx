// Controller-authored reference page: the same verified dashboard with the live data hook.
import { GlassyDashboard } from "@/components/blocks/glassy-dashboard/glassy-dashboard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardSource } from "@/lib/use-dashboard-source";

export function AnalyticsPage() {
  const { state, error, data, reload } = useDashboardSource();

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
          <Button onClick={() => void reload()}>Retry</Button>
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
          <Button onClick={() => void reload()}>Reload</Button>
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
