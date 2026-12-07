"use client";

import type React from "react";
import { useState } from "react";
import { Button } from "@/ui/atoms/Button";
import { useT } from "@/ui/hooks/useT";
import type { McpConnectionsProps, PendingConnectionAction } from "@/ui/organisms/McpConnections/McpConnections.types";

const DATE_LOCALE: Record<string, string> = { uk: "uk-UA", en: "en-US" };

export const McpConnections: React.FC<McpConnectionsProps> = ({ data, loading, pending, failed, locale, onDisconnect, onRevokeKeys }) => {
  const t = useT();
  const [asking, setAsking] = useState<PendingConnectionAction | null>(null);
  const dateFormat = new Intl.DateTimeFormat(DATE_LOCALE[locale] ?? "en-US", { day: "numeric", month: "short", year: "numeric" });

  const confirm = () => {
    if (!asking) return;
    if (asking.kind === "keys") onRevokeKeys();
    else onDisconnect(asking.clientId);
    setAsking(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm">{t("mcp.connections.title")}</span>
      {loading && <p className="text-sm text-ink-soft">{t("mcp.connections.loading")}</p>}
      {data && data.clients.length === 0 && <p className="text-sm text-ink-soft">{t("mcp.connections.none")}</p>}
      {data?.clients.map((client) => (
        <div key={client.clientId} className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm">
            {client.name}
            <span className="text-ink-soft">
              {" "}
              {t("mcp.connections.since", { date: dateFormat.format(new Date(client.connectedAt)) })}
            </span>
          </span>
          <Button
            variant="quiet"
            className="min-h-11 text-sm"
            disabled={pending}
            onClick={() => setAsking({ kind: "client", clientId: client.clientId })}
          >
            {t("mcp.connections.disconnect")}
          </Button>
        </div>
      ))}
      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
          <span className="text-sm text-ink-soft">{t("mcp.connections.keys", { count: data.keyCount })}</span>
          {data.keyCount > 0 && (
            <Button variant="quiet" className="min-h-11 text-sm" disabled={pending} onClick={() => setAsking({ kind: "keys" })}>
              {t("mcp.connections.revokeKeys")}
            </Button>
          )}
        </div>
      )}
      {asking && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">{asking.kind === "keys" ? t("mcp.connections.warningKeys") : t("mcp.connections.warningClient")}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="min-h-11 text-sm" disabled={pending} onClick={confirm}>
              {t("mcp.connections.confirm")}
            </Button>
            <Button variant="quiet" className="min-h-11 text-sm" disabled={pending} onClick={() => setAsking(null)}>
              {t("forget.cancel")}
            </Button>
          </div>
        </div>
      )}
      {failed && (
        <p role="alert" className="text-sm text-stop">
          {t("mcp.connections.error")}
        </p>
      )}
    </div>
  );
};
