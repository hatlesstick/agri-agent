import type { AlertChannelSender } from "@/modules/alerts/alerts.types";

export const webAlertSender: AlertChannelSender = {
  send: async () => "sent",
};
