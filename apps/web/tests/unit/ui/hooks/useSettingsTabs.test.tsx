import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useSettingsTabs } from "@/ui/hooks/useSettingsTabs";

describe("useSettingsTabs", () => {
  it("selects the first id and moves to another id with replaceState", () => {
    const { result } = renderHook(() => useSettingsTabs(["account", "privacy"]));
    expect(result.current.selectedId).toBe("account");
    act(() => result.current.select("privacy"));
    expect(result.current.selectedId).toBe("privacy");
    expect(window.location.hash).toBe("#privacy");
    window.history.replaceState(null, "", "/");
  });

  it("falls back to the first id when the selected one is no longer offered", () => {
    const { result, rerender } = renderHook(({ ids }) => useSettingsTabs(ids), { initialProps: { ids: ["account", "alerts", "privacy"] } });
    act(() => result.current.select("alerts"));
    rerender({ ids: ["account", "privacy"] });
    expect(result.current.selectedId).toBe("account");
    window.history.replaceState(null, "", "/");
  });
});
