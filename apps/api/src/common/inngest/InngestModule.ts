import { Module } from "@nestjs/common";
import { Inngest } from "inngest";
import { API_ENV, type ApiEnv } from "@/config";
import { INNGEST_CLIENT } from "@/common/inngest/inngest.tokens";

@Module({
  providers: [
    {
      provide: INNGEST_CLIENT,
      inject: [API_ENV],
      useFactory: (env: ApiEnv) => new Inngest({ id: "agri-agent", eventKey: env.INNGEST_EVENT_KEY, signingKey: env.INNGEST_SIGNING_KEY }),
    },
  ],
  exports: [INNGEST_CLIENT],
})
export class InngestModule {}
