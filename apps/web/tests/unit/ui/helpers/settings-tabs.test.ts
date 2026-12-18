import { describe, expect, it } from "vitest";
import { hashTabId, nextTabId } from "@/ui/helpers/settings-tabs";

const IDS = ["account", "alerts", "privacy"];

describe("settings tabs helpers", () => {
  it("reads a section id from the hash only when it names a section", () => {
    expect(hashTabId(IDS, "#alerts")).toBe("alerts");
    expect(hashTabId(IDS, "#missing")).toBeUndefined();
    expect(hashTabId(IDS, "")).toBeUndefined();
  });

  it("moves to the neighbouring tab and wraps around at both ends", () => {
    expect(nextTabId(IDS, "account", "ArrowRight")).toBe("alerts");
    expect(nextTabId(IDS, "privacy", "ArrowRight")).toBe("account");
    expect(nextTabId(IDS, "account", "ArrowLeft")).toBe("privacy");
    expect(nextTabId(IDS, "alerts", "ArrowLeft")).toBe("account");
  });

  it("jumps to the first and last tab with Home and End", () => {
    expect(nextTabId(IDS, "alerts", "Home")).toBe("account");
    expect(nextTabId(IDS, "alerts", "End")).toBe("privacy");
  });

  it("ignores other keys", () => {
    expect(nextTabId(IDS, "alerts", "Enter")).toBeUndefined();
  });
});
