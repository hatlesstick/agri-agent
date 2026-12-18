import { useCallback, useEffect, useState } from "react";
import { useAlertList } from "@/ui/hooks/useAlertList";

export function useNotificationsPanel(enabled: boolean) {
  const alerts = useAlertList(enabled);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-notifications-menu]")) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const toggle = useCallback(() => setOpen((current) => !current), []);
  const visible = enabled && !alerts.hidden && alerts.list !== null;

  return {
    visible,
    open,
    toggle,
    list: visible ? alerts.list : null,
    unread: visible ? alerts.unread : 0,
    marking: alerts.marking,
    markRead: alerts.markRead,
  };
}
