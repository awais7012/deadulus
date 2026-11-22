import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";

export interface MetricPoint {
  label: string;
  value: number;
}

export interface Metric {
  key: string;
  label: string;
  value: number;
  delta?: number;
  unit?: string;
}

export interface AnalyticsMetricsProps {
  title: string;
  description?: string;
  metrics: Metric[];
  series: MetricPoint[];
  seriesLabel?: string;
  className?: string;
}

/**
 * Data-visualisation block composed by Daedalus on the frozen `chart` primitive
 * (shadcn ChartContainer + recharts). Substitutes the missing "Analytics Bento" /
 * "Glassy Dashboard" sources: trusted authored code, fed by a real API adapter.
 */
export function AnalyticsMetrics({
  title,
  description,
  metrics,
  series,
  seriesLabel = "Value",
  className,
}: AnalyticsMetricsProps) {
  const config = {
    value: { label: seriesLabel, color: "var(--color-primary)" },
  } satisfies ChartConfig;

  return (
    <section className={cn("space-y-6", className)}>
      <div className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.key}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {metric.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {metric.value.toLocaleString()}
                {metric.unit ? <span className="ml-1 text-base text-muted-foreground">{metric.unit}</span> : null}
              </p>
              {typeof metric.delta === "number" && (
                <p
                  className={cn(
                    "mt-1 text-xs font-medium",
                    metric.delta >= 0 ? "text-emerald-600" : "text-destructive",
                  )}
                >
                  {metric.delta >= 0 ? "▲" : "▼"} {Math.abs(metric.delta)}%
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Records by category</CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer config={config} className="h-64 w-full">
            <BarChart data={series} accessibilityLayer>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                interval={0}
              />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Bar dataKey="value" fill="var(--color-value)" radius={4} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </section>
  );
}
