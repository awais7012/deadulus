import { useCallback, useEffect, useState } from "react";
import type { Metric, MetricPoint } from "@/components/blocks/analytics-metrics";
import type { ChatThreadMessage } from "@/components/blocks/chat-thread";
import type { CatalogueItem } from "@/components/blocks/product-catalogue";
import { api } from "@/lib/api";
import { toCatalogue, toChatMessages, toMetrics } from "@/lib/blocks/adapters";

type Status = "loading" | "ready" | "error";

export interface CatalogueState {
  items: CatalogueItem[];
  status: Status;
  error: string | null;
  reload: () => void;
}

export function useProductCatalogue(): CatalogueState {
  const [items, setItems] = useState<CatalogueItem[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setItems(toCatalogue(await api.products()));
      setStatus("ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Catalogue request failed");
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { items, status, error, reload: load };
}

export interface MetricsState {
  metrics: Metric[];
  series: MetricPoint[];
  status: Status;
  error: string | null;
}

export function useAnalyticsMetrics(): MetricsState {
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [series, setSeries] = useState<MetricPoint[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const parsed = toMetrics(await api.metrics());
        if (!active) return;
        setMetrics(parsed.metrics);
        setSeries(parsed.series);
        setStatus("ready");
      } catch (cause) {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "Metrics request failed");
        setStatus("error");
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return { metrics, series, status, error };
}

export interface ChatState {
  messages: ChatThreadMessage[];
  pending: boolean;
  error: string | null;
  send: (text: string) => void;
}

export function useChatThread(): ChatState {
  const [messages, setMessages] = useState<ChatThreadMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .chat()
      .then((raw) => active && setMessages(toChatMessages(raw)))
      .catch((cause: unknown) => active && setError(cause instanceof Error ? cause.message : "Failed to load messages"));
    return () => {
      active = false;
    };
  }, []);

  const send = useCallback((text: string) => {
    setPending(true);
    setError(null);
    api
      .sendChat(text)
      .then((raw) => setMessages(toChatMessages(raw)))
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Failed to send message"))
      .finally(() => setPending(false));
  }, []);

  return { messages, pending, error, send };
}
