import { linkCodeSchema, type LinkCode } from "@agri/shared/contracts";

export async function createLinkCode(): Promise<LinkCode> {
  const response = await fetch("/api/account/link-code", { method: "POST", cache: "no-store" });
  if (!response.ok) throw new Error(`link code request failed: ${response.status}`);
  return linkCodeSchema.parse(await response.json());
}
