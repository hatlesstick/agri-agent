import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { alertSettingsSchema, type AlertItem, type AlertList, type AlertSettings } from "@agri/shared/contracts";
import { problem } from "@/common/errors";
import { ProxyAuthGuard, RateLimited, RateLimitGuard } from "@/common/http";
import { ApiProblemResponses } from "@/common/openapi";
import { CurrentUserId, SessionGuard } from "@/modules/identity";
import { AlertsService } from "@/modules/alerts/AlertsService";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SAVE_ERRORS = {
  invalid_timezone: "timezone is not a valid IANA zone",
  telegram_not_linked: "the telegram channel needs a linked Telegram account",
} as const;

@ApiTags("alerts")
@Controller("alerts")
@UseGuards(ProxyAuthGuard, RateLimitGuard, SessionGuard)
export class AlertsController {
  constructor(@Inject(AlertsService) private readonly alerts: AlertsService) {}

  @Get()
  @RateLimited("session")
  @ApiProblemResponses({ 403: ["forbidden"], 429: ["rate_limited"] })
  list(@CurrentUserId() userId: string): Promise<AlertList> {
    if (!this.alerts.canUse(userId)) throw problem("forbidden", 403);
    return this.alerts.list(userId);
  }

  @Post(":id/read")
  @HttpCode(200)
  @RateLimited("session")
  @ApiProblemResponses({ 403: ["forbidden"], 404: ["not_found"], 429: ["rate_limited"] })
  async markRead(@CurrentUserId() userId: string, @Param("id") id: string): Promise<AlertItem> {
    if (!this.alerts.canUse(userId)) throw problem("forbidden", 403);
    if (!UUID.test(id)) throw problem("not_found", 404);
    const alert = await this.alerts.markRead(userId, id);
    if (!alert) throw problem("not_found", 404);
    return alert;
  }

  @Get("settings")
  @RateLimited("session")
  @ApiProblemResponses({ 403: ["forbidden"], 429: ["rate_limited"] })
  get(@CurrentUserId() userId: string): Promise<AlertSettings> {
    if (!this.alerts.canUse(userId)) throw problem("forbidden", 403);
    return this.alerts.get(userId);
  }

  @Put("settings")
  @RateLimited("session")
  @ApiProblemResponses({ 400: ["invalid_request"], 403: ["forbidden"], 429: ["rate_limited"] })
  async save(@CurrentUserId() userId: string, @Body() body: unknown): Promise<AlertSettings> {
    if (!this.alerts.canUse(userId)) throw problem("forbidden", 403);
    const parsed = alertSettingsSchema.safeParse(body);
    if (!parsed.success) throw problem("invalid_request", 400);
    const result = await this.alerts.save(userId, parsed.data);
    if (!result.ok) throw problem("invalid_request", 400, SAVE_ERRORS[result.error]);
    return result.settings;
  }
}
