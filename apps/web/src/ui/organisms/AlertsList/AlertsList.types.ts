import type { AlertItem } from "@agri/shared/contracts";

export type AlertsListProps = {
  alerts: AlertItem[];
  unread: number;
  marking: boolean;
  onMarkRead: (id: string) => void;
};
