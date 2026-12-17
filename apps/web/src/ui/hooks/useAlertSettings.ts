import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AlertSettings } from "@agri/shared/contracts";
import { alertKeys, fetchAlertSettings, saveAlertSettings } from "@/ui/queries/alert-queries";

export function useAlertSettings() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: alertKeys.settings, queryFn: fetchAlertSettings });
  const save = useMutation({
    mutationFn: (settings: AlertSettings) => saveAlertSettings(settings),
    onSuccess: (saved) => queryClient.setQueryData(alertKeys.settings, saved),
  });
  return {
    settings: query.data ?? null,
    hidden: query.isSuccess && query.data === null,
    loading: query.isPending,
    failed: query.isError,
    saving: save.isPending,
    saved: save.isSuccess,
    saveFailed: save.isError,
    save: (settings: AlertSettings) => save.mutate(settings),
  };
}
