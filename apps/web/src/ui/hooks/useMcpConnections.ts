"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { disconnectMcpClient, fetchMcpConnections, mcpConnectionKeys, revokeMcpKeys } from "@/ui/queries/mcp-connection-queries";

export function useMcpConnections(enabled: boolean) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: mcpConnectionKeys.all, queryFn: fetchMcpConnections, enabled });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: mcpConnectionKeys.all });
  const disconnect = useMutation({ mutationFn: disconnectMcpClient, onSuccess: refresh });
  const revoke = useMutation({ mutationFn: revokeMcpKeys, onSuccess: refresh });
  return {
    data: query.data ?? null,
    loading: query.isLoading,
    failed: query.isError || disconnect.isError || revoke.isError,
    pending: disconnect.isPending || revoke.isPending,
    disconnect: (clientId: string) => disconnect.mutate(clientId),
    revokeKeys: () => revoke.mutate(),
  };
}
