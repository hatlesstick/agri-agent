import { describe, expect, it } from "vitest";
import { alertListQuery, alertKeys } from "@/ui/queries/alert-queries";

describe("alertListQuery", () => {
  it("refreshes the list in the background at most every minute while the tab is visible", () => {
    expect(alertListQuery.queryKey).toEqual(alertKeys.list);
    expect(alertListQuery.refetchInterval).toBeLessThanOrEqual(60_000);
    expect(alertListQuery.refetchIntervalInBackground).toBe(false);
    expect(alertListQuery.staleTime).toBe(0);
    expect(alertListQuery.refetchOnWindowFocus).toBe(true);
  });
});
