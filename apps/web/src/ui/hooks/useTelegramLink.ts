import { useMutation } from "@tanstack/react-query";
import { createLinkCode } from "@/ui/queries/link-queries";

export function useTelegramLink() {
  const issue = useMutation({ mutationFn: createLinkCode });
  return {
    issue: () => issue.mutate(),
    code: issue.data ?? null,
    pending: issue.isPending,
    failed: issue.isError,
  };
}
