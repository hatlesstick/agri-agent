import { createHash, timingSafeEqual } from "node:crypto";

export function secretsMatch(expected: string, provided: string | undefined): boolean {
  if (provided === undefined) return false;
  const a = createHash("sha256").update(expected).digest();
  const b = createHash("sha256").update(provided).digest();
  return timingSafeEqual(a, b);
}
