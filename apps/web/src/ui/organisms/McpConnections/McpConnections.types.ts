import type { McpConnectionsResponse } from "@agri/shared/contracts";

export type McpConnectionsProps = {
  data: McpConnectionsResponse | null;
  loading: boolean;
  pending: boolean;
  failed: boolean;
  locale: string;
  onDisconnect: (clientId: string) => void;
  onRevokeKeys: () => void;
};

export type PendingConnectionAction = { kind: "client"; clientId: string } | { kind: "keys" };
