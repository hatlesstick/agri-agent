import { describe, expect, it } from "vitest";
import { dueLocalDate, isDue, localMoment } from "@/modules/alerts/domain/alert-schedule";

const KYIV = { enabled: true, sendAt: "07:30", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null };

describe("localMoment", () => {
  it("reads the date and clock in the given zone", () => {
    expect(localMoment(new Date("2026-12-17T05:30:00Z"), "Europe/Kyiv")).toEqual({ date: "2026-12-17", time: "07:30" });
  });
});

describe("dueLocalDate", () => {
  it("is due from the send time for two hours only", () => {
    expect(dueLocalDate(KYIV, new Date("2026-12-17T05:29:00Z"))).toBeNull();
    expect(dueLocalDate(KYIV, new Date("2026-12-17T05:30:00Z"))).toBe("2026-12-17");
    expect(dueLocalDate(KYIV, new Date("2026-12-17T07:29:00Z"))).toBe("2026-12-17");
    expect(dueLocalDate(KYIV, new Date("2026-12-17T07:30:00Z"))).toBeNull();
  });

  it("is never due when the user has switched alerts off", () => {
    expect(dueLocalDate({ ...KYIV, enabled: false }, new Date("2026-12-17T05:40:00Z"))).toBeNull();
  });

  it("is not due inside quiet hours", () => {
    expect(isDue({ ...KYIV, quietFrom: "07:00", quietTo: "08:00" }, new Date("2026-12-17T05:40:00Z"))).toBe(false);
    expect(isDue({ ...KYIV, quietFrom: "08:00", quietTo: "09:00" }, new Date("2026-12-17T05:40:00Z"))).toBe(true);
  });

  it("uses the user's zone, not UTC", () => {
    const paris = { ...KYIV, sendAt: "07:00", timezone: "Europe/Paris" };
    expect(dueLocalDate(paris, new Date("2026-12-17T06:00:00Z"))).toBe("2026-12-17");
    expect(dueLocalDate(paris, new Date("2026-12-17T05:59:00Z"))).toBeNull();
  });

  it("keeps a send at 23:30 due until 01:30 under the date it was scheduled", () => {
    const late = { ...KYIV, sendAt: "23:30" };
    expect(dueLocalDate(late, new Date("2026-12-17T21:29:00Z"))).toBeNull();
    expect(dueLocalDate(late, new Date("2026-12-17T21:30:00Z"))).toBe("2026-12-17");
    expect(dueLocalDate(late, new Date("2026-12-17T22:10:00Z"))).toBe("2026-12-17");
    expect(dueLocalDate(late, new Date("2026-12-17T23:29:00Z"))).toBe("2026-12-17");
    expect(dueLocalDate(late, new Date("2026-12-17T23:30:00Z"))).toBeNull();
  });

  it("is due from a send just after midnight under that day's date", () => {
    const early = { ...KYIV, sendAt: "00:15" };
    expect(dueLocalDate(early, new Date("2026-12-17T21:59:00Z"))).toBeNull();
    expect(dueLocalDate(early, new Date("2026-12-17T22:15:00Z"))).toBe("2026-12-18");
  });

  it("keeps the 04:00 send on the spring change day in Kyiv", () => {
    const early = { ...KYIV, sendAt: "04:00" };
    expect(dueLocalDate(early, new Date("2027-03-28T01:00:00Z"))).toBe("2027-03-28");
    expect(dueLocalDate(early, new Date("2027-03-28T00:30:00Z"))).toBeNull();
  });

  it("does not send twice-counted hours on the autumn change day in Kyiv", () => {
    const early = { ...KYIV, sendAt: "04:00" };
    expect(dueLocalDate(early, new Date("2027-10-31T01:00:00Z"))).toBeNull();
    expect(dueLocalDate(early, new Date("2027-10-31T02:00:00Z"))).toBe("2027-10-31");
  });
});
