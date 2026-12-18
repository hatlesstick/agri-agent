import type { ReactNode } from "react";

export type NotificationsMenuProps = {
  unread: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};
