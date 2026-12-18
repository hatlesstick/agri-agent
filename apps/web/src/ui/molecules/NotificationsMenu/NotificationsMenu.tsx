import type React from "react";
import { Bell } from "lucide-react";
import { Icon } from "@/ui/atoms/Icon";
import { useT } from "@/ui/hooks/useT";
import type { NotificationsMenuProps } from "./NotificationsMenu.types";

export const NotificationsMenu: React.FC<NotificationsMenuProps> = ({ unread, open, onToggle, children }) => {
  const t = useT();
  return (
    <div data-notifications-menu className="relative flex items-center">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("notifications.label")}
        onClick={onToggle}
        className="relative grid size-11 place-items-center rounded-full border border-rule bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
      >
        <Icon icon={Bell} size={20} />
        {unread > 0 ? (
          <span data-testid="alerts-unread-badge" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-stop px-1 text-center text-xs font-semibold leading-5 text-paper">
            {unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div role="dialog" aria-label={t("notifications.label")} className="absolute right-0 top-14 z-10 w-80 rounded-2xl border border-rule bg-surface p-3">
          {children}
        </div>
      ) : null}
    </div>
  );
};
