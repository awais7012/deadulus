// Application adapters: transform domain API responses into the exact shapes the
// presentational blocks expect. They validate rather than trust the payload, and they
// never substitute demo data for a failed request.
import type { Metric, MetricPoint } from "@/components/blocks/analytics-metrics";
import type { ChatThreadMessage } from "@/components/blocks/chat-thread";
import type { CatalogueItem } from "@/components/blocks/product-catalogue";

export class AdapterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdapterError";
  }
}

function asRecord(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new AdapterError(`${where} is not an object`);
  }
  return value as Record<string, unknown>;
}

export function toCatalogue(value: unknown): CatalogueItem[] {
  if (!Array.isArray(value)) throw new AdapterError("Expected an array of products");
  return value.map((row, index) => {
    const record = asRecord(row, `Product ${index}`);
    if (typeof record.id !== "number" && typeof record.id !== "string") {
      throw new AdapterError(`Product ${index} has no valid id`);
    }
    if (typeof record.name !== "string" || record.name.length === 0) {
      throw new AdapterError(`Product ${index} has no name`);
    }
    const price = typeof record.price === "number" ? record.price : Number(record.price);
    if (!Number.isFinite(price)) throw new AdapterError(`Product ${index} has an invalid price`);
    return {
      id: record.id,
      name: record.name,
      description: typeof record.description === "string" ? record.description : undefined,
      category: typeof record.category === "string" ? record.category : undefined,
      price,
      currency: typeof record.currency === "string" ? record.currency : undefined,
      imageUrl:
        typeof record.image_url === "string" && record.image_url ? record.image_url : null,
    };
  });
}

export function toMetrics(value: unknown): { metrics: Metric[]; series: MetricPoint[] } {
  const record = asRecord(value, "Metrics response");
  if (!Array.isArray(record.metrics) || !Array.isArray(record.series)) {
    throw new AdapterError("Metrics response must include metrics and series arrays");
  }
  const metrics = record.metrics.map((raw, index) => {
    const metric = asRecord(raw, `Metric ${index}`);
    if (typeof metric.key !== "string" || typeof metric.label !== "string") {
      throw new AdapterError(`Metric ${index} is missing key or label`);
    }
    const value = Number(metric.value);
    if (!Number.isFinite(value)) throw new AdapterError(`Metric ${index} has a non-numeric value`);
    return {
      key: metric.key,
      label: metric.label,
      value,
      delta: typeof metric.delta === "number" ? metric.delta : undefined,
      unit: typeof metric.unit === "string" ? metric.unit : undefined,
    };
  });
  const series = record.series.map((raw, index) => {
    const point = asRecord(raw, `Series point ${index}`);
    const value = Number(point.value);
    if (typeof point.label !== "string" || !Number.isFinite(value)) {
      throw new AdapterError(`Series point ${index} is malformed`);
    }
    return { label: point.label, value };
  });
  return { metrics, series };
}

export function toChatMessages(value: unknown): ChatThreadMessage[] {
  if (!Array.isArray(value)) throw new AdapterError("Expected an array of chat messages");
  return value.map((raw, index) => {
    const message = asRecord(raw, `Message ${index}`);
    if (typeof message.id !== "number" && typeof message.id !== "string") {
      throw new AdapterError(`Message ${index} has no id`);
    }
    if (message.role !== "user" && message.role !== "assistant") {
      throw new AdapterError(`Message ${index} has an invalid role`);
    }
    if (typeof message.content !== "string") {
      throw new AdapterError(`Message ${index} has no content`);
    }
    return { id: message.id, role: message.role, content: message.content };
  });
}
