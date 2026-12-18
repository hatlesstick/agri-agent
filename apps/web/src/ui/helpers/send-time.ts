export const SEND_HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));

export const SEND_MINUTES = ["00", "15", "30", "45"];

export function splitSendTime(sendAt: string): { hour: string; minute: string } {
  const [hour = "00", minute = "00"] = sendAt.split(":");
  return { hour, minute };
}

export function joinSendTime(hour: string, minute: string): string {
  return `${hour}:${minute}`;
}
