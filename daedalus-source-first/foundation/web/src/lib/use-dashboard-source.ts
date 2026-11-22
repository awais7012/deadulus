// Shared controller hook for the dashboard source (loading / empty / error / retry).
import { useCallback, useEffect, useState } from "react";
import type { DashboardData } from "@/components/blocks/glassy-dashboard/glassy-dashboard";
import { api } from "@/lib/api";
import { buildDashboardData, parseMetrics } from "@/lib/dashboard-data";

export type DashboardSourceState = "loading" | "ready" | "empty" | "error";

export interface DashboardSource {
  state: DashboardSourceState;
  error: string | null;
  data: DashboardData | null;
  reload: () => void;
}

export function useDashboardSource(): DashboardSource {
  const [state, setState] = useState<DashboardSourceState>("loading");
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

  return { state, error, data, reload: load };
}
