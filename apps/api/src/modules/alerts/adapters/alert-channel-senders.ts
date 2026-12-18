import type { AlertChannelSender, AlertChannelSenders } from "@/modules/alerts/alerts.types";

export function buildAlertChannelSenders(web: AlertChannelSender, telegram: AlertChannelSender | null): AlertChannelSenders {
  return telegram ? { web, telegram } : { web };
}
