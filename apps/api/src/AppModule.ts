import { Module, type DynamicModule } from "@nestjs/common";
import { LoggerModule } from "nestjs-pino";
import { CacheModule } from "@/common/cache";
import { ClockModule } from "@/common/clock";
import { HttpModule } from "@/common/http";
import { RateLimitModule } from "@/common/rate-limit";
import { ConfigModule, type ApiEnv } from "@/config";
import { DatabaseModule } from "@/database";
import { ChatModule } from "@/modules/chat";
import { AlertsModule } from "@/modules/alerts";
import { FieldsModule } from "@/modules/fields";
import { ApprovalsModule } from "@/modules/approvals";
import { PrivacyModule } from "@/modules/privacy";
import { ConversationsModule } from "@/modules/conversations";
import { JobsModule } from "@/modules/jobs";
import { IdentityModule } from "@/modules/identity";
import { SprayCheckModule } from "@/modules/spray-check";
import { McpModule } from "@/modules/mcp";
import { ObservabilityModule, pinoHttpOptions } from "@/observability";

@Module({})
export class AppModule {
  static register(env: ApiEnv): DynamicModule {
    return {
      module: AppModule,
      imports: [ConfigModule.forRoot(env), LoggerModule.forRoot({ pinoHttp: pinoHttpOptions(env) }), DatabaseModule, ClockModule, RateLimitModule, HttpModule, CacheModule, ObservabilityModule, IdentityModule, FieldsModule, AlertsModule, ApprovalsModule, PrivacyModule, ConversationsModule, JobsModule, ChatModule, SprayCheckModule, McpModule],
    };
  }
}
