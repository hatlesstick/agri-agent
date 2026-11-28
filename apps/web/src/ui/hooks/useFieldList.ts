import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FieldEdit } from "@agri/shared/contracts";
import { fetchFields, fieldKeys, updateField } from "@/ui/queries/field-queries";

export function useFieldList() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: fieldKeys.list, queryFn: fetchFields });
  const save = useMutation({
    mutationFn: ({ id, edit }: { id: string; edit: FieldEdit }) => updateField(id, edit),
    onSettled: () => queryClient.invalidateQueries({ queryKey: fieldKeys.list }),
  });
  return {
    fields: query.data?.fields ?? [],
    loading: query.isPending,
    failed: query.isError,
    saving: save.isPending,
    saveError: save.error,
    resetSaveError: () => save.reset(),
    save: (id: string, edit: FieldEdit) => save.mutateAsync({ id, edit }),
  };
}
