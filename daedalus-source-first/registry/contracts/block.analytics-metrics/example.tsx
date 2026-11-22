import { AnalyticsMetrics } from "@/components/blocks/analytics-metrics";
import type { Metric, MetricPoint } from "@/components/blocks/analytics-metrics";
export function Overview({ metrics, series }: { metrics: Metric[]; series: MetricPoint[] }) {
  return <AnalyticsMetrics title="Collection activity" metrics={metrics} series={series} />;
}
