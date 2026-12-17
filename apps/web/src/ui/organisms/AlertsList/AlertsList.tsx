"use client";

import type React from "react";
import { Button } from "@/ui/atoms/Button";
import { useT } from "@/ui/hooks/useT";
import type { AlertsListProps } from "@/ui/organisms/AlertsList/AlertsList.types";

export const AlertsList: React.FC<AlertsListProps> = ({ alerts, unread, marking, onMarkRead }) => {
  const t = useT();
  return (
    <section aria-label={t("alerts.listTitle")} className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold text-ink-soft">
        {t("alerts.listTitle")}
        {unread > 0 ? <span className="ml-2 rounded-full bg-brand-wash px-2 py-0.5 text-xs text-ink">{t("alerts.unread", { count: unread })}</span> : null}
      </h2>
      {alerts.length === 0 ? <p className="text-sm text-ink-soft">{t("alerts.listEmpty")}</p> : null}
      <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
        {alerts.map((alert) => (
          <li key={alert.id} className={`flex flex-col gap-1 rounded-xl border border-rule p-3 text-sm ${alert.readAt ? "" : "bg-brand-wash"}`}>
            <span className="text-xs text-ink-soft">{alert.localDate}</span>
            <p className="whitespace-pre-line">{alert.content}</p>
            {alert.readAt ? (
              <span className="text-xs text-ink-soft">{t("alerts.read")}</span>
            ) : (
              <Button variant="quiet" disabled={marking} onClick={() => onMarkRead(alert.id)} className="min-h-0 self-start p-0 text-xs">
                {t("alerts.markRead")}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
