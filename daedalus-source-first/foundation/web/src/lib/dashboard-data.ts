// Controller-owned adapter: real Express/MySQL payloads -> the typed Glassy Dashboard data contract.
// It deliberately exposes only what the schema actually has and marks the rest unsupported.
import type { DashboardData } from "@/components/blocks/glassy-dashboard/glassy-dashboard";
import type { Product } from "@/lib/contracts/products";
import type { RecordRow } from "@/lib/types";

export interface MetricsPayload {
  metrics: { key: string; label: string; value: number }[];
  series: { label: string; value: number }[];
}

/** Parse the /api/metrics payload without `any` or assertions. */
export function parseMetrics(value: unknown): MetricsPayload {
  if (typeof value !== "object" || value === null) throw new Error("metrics payload is not an object");
  const record = value as Record<string, unknown>;
  const metrics = Array.isArray(record.metrics) ? record.metrics : null;
  const series = Array.isArray(record.series) ? record.series : null;
  if (!metrics || !series) throw new Error("metrics payload is missing metrics/series");
  const rows = metrics.map((item) => {
    if (typeof item !== "object" || item === null) throw new Error("invalid metric row");
    const row = item as Record<string, unknown>;
    if (typeof row.key !== "string" || typeof row.label !== "string" || typeof row.value !== "number") {
      throw new Error("invalid metric row fields");
    }
    return { key: row.key, label: row.label, value: row.value };
  });
  const points = series.map((item) => {
    if (typeof item !== "object" || item === null) throw new Error("invalid series row");
    const point = item as Record<string, unknown>;
    if (typeof point.label !== "string" || typeof point.value !== "number") throw new Error("invalid series fields");
    return { label: point.label, value: point.value };
  });
  return { metrics: rows, series: points };
}

/** Capabilities the current schema cannot back. Surfaced verbatim in the UI and registry metadata. */
export const DASHBOARD_UNSUPPORTED = [
  "orders",
  "visitors",
  "refunds",
  "automation",
  "subscribers",
  "churn",
  "open-tickets",
  "device-mix",
  "revenue-history",
  "automation-capacity",
  "work-board",
];

function shortTime(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Build dashboard data from the real catalogue and record store.
 * Only counts and the catalogue value are genuine; every commerce metric is marked unsupported.
 */
export function buildDashboardData(metrics: MetricsPayload, products: Product[], records: RecordRow[]): DashboardData {
  const metric = (key: string) => metrics.metrics.find((row) => row.key === key)?.value ?? 0;
  const catalogueValue = products.reduce((sum, product) => sum + (Number.isFinite(product.price) ? product.price : 0), 0);
  const recent = [...records].sort((a, b) => b.updated_at - a.updated_at).slice(0, 6);
  return {
    defaultPeriod: "All records",
    periods: [
      {
        label: "All records",
        seriesLabel: "Records",
        metrics: {
          revenue: { label: "Catalogue value", value: catalogueValue, format: "compact", detail: "current catalogue" },
          orders: { label: "Products", value: metric("products"), detail: "in the catalogue" },
          visitors: { label: "Categories", value: metric("categories"), detail: "record categories" },
          refunds: { label: "Refunds", value: 0, supported: false },
          automation: { label: "Automation runs", value: 0, supported: false },
          subscribers: { label: "Subscribers", value: 0, supported: false },
          churn: { label: "Churn rate", value: 0, format: "percent", supported: false },
          openTickets: { label: "Open tickets", value: 0, supported: false },
        },
        series: metrics.series.map((point) => ({ label: point.label, value: point.value })),
        automation: [],
        activity: recent.map((row) => ({
          id: `R-${row.id}`,
          event: row.title,
          source: row.category,
          status: "Recorded",
          time: shortTime(row.updated_at),
        })),
      },
    ],
    titles: {
      balance: "Catalogue value",
      automationPanel: "Records by category",
      trendPanel: "Records by category",
      metricsPanel: "Records by category",
      devicePanel: "Device breakdown",
      activityPanel: "Recent records",
      workPanel: "Operations board",
      snapshot: "Records snapshot",
    },
    unsupported: DASHBOARD_UNSUPPORTED,
  };
}
