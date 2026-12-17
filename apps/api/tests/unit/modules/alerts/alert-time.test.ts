import { describe, expect, it } from "vitest";
import { isInQuietHours, isValidTimeZone } from "@/modules/alerts/domain/alert-time";

describe("isInQuietHours", () => {
  it("is false when quiet hours are not set", () => {
    expect(isInQuietHours("23:00", null, null)).toBe(false);
  });

  it("covers a window that stays inside one day", () => {
    expect(isInQuietHours("13:00", "12:00", "14:00")).toBe(true);
    expect(isInQuietHours("14:00", "12:00", "14:00")).toBe(false);
  });

  it("covers a window that crosses midnight", () => {
    expect(isInQuietHours("23:30", "22:00", "07:00")).toBe(true);
    expect(isInQuietHours("06:59", "22:00", "07:00")).toBe(true);
    expect(isInQuietHours("07:00", "22:00", "07:00")).toBe(false);
    expect(isInQuietHours("12:00", "22:00", "07:00")).toBe(false);
  });

  it("treats equal bounds as empty", () => {
    expect(isInQuietHours("08:00", "08:00", "08:00")).toBe(false);
  });
});

describe("isValidTimeZone", () => {
  it("accepts IANA zones and rejects anything else", () => {
    expect(isValidTimeZone("Europe/Kyiv")).toBe(true);
    expect(isValidTimeZone("Europe/Paris")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});
