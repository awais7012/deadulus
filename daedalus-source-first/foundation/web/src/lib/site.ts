import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Site } from "@/lib/types";

let cached: Site | null = null;

export async function loadSite(): Promise<Site> {
  if (!cached) cached = await api.site();
  return cached;
}

export function useSite(): { site: Site | null; error: string | null } {
  const [site, setSite] = useState<Site | null>(cached);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    loadSite()
      .then((value) => active && setSite(value))
      .catch((cause: unknown) => active && setError(cause instanceof Error ? cause.message : "Failed to load site"));
    return () => {
      active = false;
    };
  }, []);
  return { site, error };
}
