import { describe, expect, it } from "vitest";
import { alertSettingsSchema } from "@agri/shared/contracts";

const valid = { enabled: true, sendAt: "07:30", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null, channels: ["web"], locale: "uk" };

describe("alertSettingsSchema", () => {
  it("accepts a valid morning setting", () => {
    expect(alertSettingsSchema.safeParse(valid).success).toBe(true);
  });

  it.each(["03:45", "12:00", "07:10", "07:7", "7:00"])("rejects send_at %s", (sendAt) => {
    expect(alertSettingsSchema.safeParse({ ...valid, sendAt }).success).toBe(false);
  });

  it("accepts the edges of the allowed range", () => {
    expect(alertSettingsSchema.safeParse({ ...valid, sendAt: "04:00" }).success).toBe(true);
    expect(alertSettingsSchema.safeParse({ ...valid, sendAt: "11:45" }).success).toBe(true);
  });

  it("requires quiet hours to have both bounds or neither", () => {
    expect(alertSettingsSchema.safeParse({ ...valid, quietFrom: "22:00", quietTo: null }).success).toBe(false);
    expect(alertSettingsSchema.safeParse({ ...valid, quietFrom: "22:00", quietTo: "07:00" }).success).toBe(true);
  });

  it("rejects duplicate channels and an unknown locale", () => {
    expect(alertSettingsSchema.safeParse({ ...valid, channels: ["web", "web"] }).success).toBe(false);
    expect(alertSettingsSchema.safeParse({ ...valid, channels: [] }).success).toBe(false);
    expect(alertSettingsSchema.safeParse({ ...valid, locale: "de" }).success).toBe(false);
  });
});
