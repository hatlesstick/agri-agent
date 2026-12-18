import { describe, expect, it } from "vitest";
import { buildAlertChannelSenders } from "@/modules/alerts/adapters/alert-channel-senders";
import { webAlertSender } from "@/modules/alerts/adapters/WebAlertSender";

describe("buildAlertChannelSenders", () => {
  it("has only the web channel when no Telegram token is configured", () => {
    expect(Object.keys(buildAlertChannelSenders(webAlertSender, null))).toEqual(["web"]);
  });

  it("adds Telegram when its sender exists", () => {
    const telegram = { send: async () => ({ outcome: "sent" as const }) };
    expect(Object.keys(buildAlertChannelSenders(webAlertSender, telegram)).sort()).toEqual(["telegram", "web"]);
  });
});
