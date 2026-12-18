import { alertItemSchema, alertListSchema, alertSettingsSchema, type AlertItem, type AlertList, type AlertSettings } from "@agri/shared/contracts";

export const alertKeys = {
  settings: ["alerts", "settings"] as const,
  list: ["alerts", "list"] as const,
};

export const ALERT_LIST_REFRESH_MS = 60_000;

export class AlertRequestError extends Error {
  constructor(readonly status: number) {
    super(`alert request failed: ${status}`);
    this.name = "AlertRequestError";
  }
}

export async function fetchAlertSettings(): Promise<AlertSettings | null> {
  const response = await fetch("/api/alerts/settings", { cache: "no-store" });
  if (response.status === 403) return null;
  if (!response.ok) throw new AlertRequestError(response.status);
  return alertSettingsSchema.parse(await response.json());
}

export async function saveAlertSettings(settings: AlertSettings): Promise<AlertSettings> {
  const response = await fetch("/api/alerts/settings", {
    method: "PUT",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(settings),
  });
  if (!response.ok) throw new AlertRequestError(response.status);
  return alertSettingsSchema.parse(await response.json());
}

export async function fetchAlertList(): Promise<AlertList | null> {
  const response = await fetch("/api/alerts", { cache: "no-store" });
  if (response.status === 403) return null;
  if (!response.ok) throw new AlertRequestError(response.status);
  return alertListSchema.parse(await response.json());
}

export const alertListQuery = {
  queryKey: alertKeys.list,
  queryFn: fetchAlertList,
  staleTime: 0,
  refetchOnWindowFocus: true,
  refetchInterval: ALERT_LIST_REFRESH_MS,
  refetchIntervalInBackground: false,
} as const;

export async function markAlertRead(id: string): Promise<AlertItem> {
  const response = await fetch(`/api/alerts/${encodeURIComponent(id)}/read`, { method: "POST", cache: "no-store" });
  if (!response.ok) throw new AlertRequestError(response.status);
  return alertItemSchema.parse(await response.json());
}
