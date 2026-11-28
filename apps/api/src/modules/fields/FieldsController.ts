import { Body, Controller, Get, Inject, Param, Patch, UseGuards } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { fieldEditSchema, type Field, type FieldsList } from "@agri/shared/contracts";
import { problem } from "@/common/errors";
import { ProxyAuthGuard, RateLimited, RateLimitGuard } from "@/common/http";
import { ApiProblemResponses } from "@/common/openapi";
import { CurrentUserId, SessionGuard } from "@/modules/identity";
import { FieldsService } from "@/modules/fields/FieldsService";
import { FieldNameTakenError } from "@/modules/fields/fields.types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@ApiTags("fields")
@Controller("fields")
@UseGuards(ProxyAuthGuard, RateLimitGuard, SessionGuard)
export class FieldsController {
  constructor(@Inject(FieldsService) private readonly fields: FieldsService) {}

  @Get()
  @RateLimited("session")
  @ApiProblemResponses({ 403: ["forbidden"], 429: ["rate_limited"] })
  list(@CurrentUserId() userId: string): Promise<FieldsList> {
    return this.fields.list(userId);
  }

  @Patch(":id")
  @RateLimited("session")
  @ApiProblemResponses({ 400: ["invalid_request"], 403: ["forbidden"], 404: ["not_found"], 409: ["field_name_taken"], 429: ["rate_limited"] })
  async update(@CurrentUserId() userId: string, @Param("id") id: string, @Body() body: unknown): Promise<Field> {
    if (!UUID.test(id)) throw problem("not_found", 404);
    const parsed = fieldEditSchema.safeParse(body);
    if (!parsed.success) throw problem("invalid_request", 400);
    try {
      const updated = await this.fields.update(userId, id, parsed.data);
      if (!updated) throw problem("not_found", 404);
      return updated;
    } catch (error) {
      if (error instanceof FieldNameTakenError) throw problem("field_name_taken", 409);
      throw error;
    }
  }
}
