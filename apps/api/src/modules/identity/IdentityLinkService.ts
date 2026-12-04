import { Inject, Injectable } from "@nestjs/common";
import { CLOCK, type Clock } from "@/common/clock";
import type { LinkCode } from "@agri/shared/contracts";
import { LINK_CODE_TTL_MS, hashLinkCode, newLinkCode } from "@/modules/identity/link/link-code";
import { LinkRepository, type RedeemOutcome } from "@/modules/identity/repositories/LinkRepository";

@Injectable()
export class IdentityLinkService {
  constructor(
    @Inject(LinkRepository) private readonly links: LinkRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async issue(userId: string): Promise<LinkCode> {
    const code = newLinkCode();
    const now = this.clock();
    const expiresAt = new Date(now.getTime() + LINK_CODE_TTL_MS);
    await this.links.issue(userId, hashLinkCode(code), expiresAt, now);
    return { code, expiresAt: expiresAt.toISOString() };
  }

  redeem(code: string, telegramUserId: string): Promise<RedeemOutcome> {
    return this.links.redeem(hashLinkCode(code), telegramUserId, this.clock());
  }
}
