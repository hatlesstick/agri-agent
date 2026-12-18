import { describe, expect, it } from "vitest";
import { joinSendTime, SEND_HOURS, SEND_MINUTES, splitSendTime } from "@/ui/helpers/send-time";

describe("send time helpers", () => {
  it("offers every hour of the day and four quarter-hour minutes", () => {
    expect(SEND_HOURS).toHaveLength(24);
    expect(SEND_HOURS[0]).toBe("00");
    expect(SEND_HOURS.at(-1)).toBe("23");
    expect(SEND_MINUTES).toEqual(["00", "15", "30", "45"]);
  });

  it("splits HH:MM into hour and minute and joins them back", () => {
    expect(splitSendTime("07:45")).toEqual({ hour: "07", minute: "45" });
    expect(joinSendTime("07", "45")).toBe("07:45");
  });
});
