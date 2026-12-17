import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { alertKeys, fetchAlertList, markAlertRead } from "@/ui/queries/alert-queries";

export function useAlertList(enabled: boolean) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: alertKeys.list, queryFn: fetchAlertList, enabled, refetchOnWindowFocus: true });
  const read = useMutation({
    mutationFn: (id: string) => markAlertRead(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: alertKeys.list }),
  });
  return {
    list: query.data ?? null,
    hidden: query.isSuccess && query.data === null,
    loading: query.isPending && enabled,
    failed: query.isError,
    unread: query.data?.unread ?? 0,
    markRead: (id: string) => read.mutate(id),
    marking: read.isPending,
  };
}
