import type React from "react";
import { useNotificationsPanel } from "@/ui/hooks/useNotificationsPanel";
import { NotificationsMenu } from "@/ui/molecules/NotificationsMenu";
import { AlertsList } from "@/ui/organisms/AlertsList";
import type { NotificationsPanelProps } from "./NotificationsPanel.types";

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({ enabled }) => {
  const panel = useNotificationsPanel(enabled);
  if (!panel.visible || !panel.list) return null;
  return (
    <NotificationsMenu unread={panel.unread} open={panel.open} onToggle={panel.toggle}>
      <AlertsList alerts={panel.list.alerts} unread={panel.unread} marking={panel.marking} onMarkRead={panel.markRead} />
    </NotificationsMenu>
  );
};
