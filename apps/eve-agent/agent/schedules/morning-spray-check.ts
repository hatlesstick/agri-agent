import { defineSchedule } from "eve/schedules";

export default defineSchedule({
  cron: "0 7 * * *",
  timezone: "Europe/Kyiv",
  content: "Run the morning spray check for all saved fields as described in your instructions.",
});
