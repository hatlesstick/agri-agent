import { createHash, randomBytes } from "node:crypto";

export const ACCESS_TTL_SECONDS = 3600;
export const REFRESH_TTL_SECONDS = 2592000;
export const CODE_TTL_SECONDS = 300;

export function newOpaqueToken(prefix: string): string {
  return `${prefix}_${randomBytes(32).toString("base64url")}`;
}

export function hashOpaqueToken(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
