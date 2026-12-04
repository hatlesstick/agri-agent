import { Controller, Inject, Post, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type { LinkCode } from "@agri/shared/contracts";
import { ProxyAuthGuard, RateLimited, RateLimitGuard } from "@/common/http";
import { CurrentUserId } from "@/modules/identity/session/current-user-id.decorator";
import { SessionGuard } from "@/modules/identity/session/SessionGuard";
import { IdentityLinkService } from "@/modules/identity/IdentityLinkService";

@ApiTags("account")
@Controller("account")
@UseGuards(ProxyAuthGuard, RateLimitGuard, SessionGuard)
export class IdentityLinkController {
  constructor(@Inject(IdentityLinkService) private readonly links: IdentityLinkService) {}

  @Post("link-code")
  @RateLimited("session")
  issue(@CurrentUserId() userId: string): Promise<LinkCode> {
    return this.links.issue(userId);
  }
}
