import { Module } from "@nestjs/common";
import { CLOCK, type Clock } from "@/common/clock";
import { INNGEST_CLIENT, InngestModule, type InngestClient } from "@/common/inngest";
import { FieldsModule } from "@/modules/fields";
import { IdentityModule } from "@/modules/identity";
import { WeatherModule } from "@/modules/weather";
import { AlertsController } from "@/modules/alerts/AlertsController";
import { AlertsService } from "@/modules/alerts/AlertsService";
import { AlertDeliveryService } from "@/modules/alerts/AlertDeliveryService";
import { ALERT_CHANNEL_SENDERS, ALERT_FUNCTIONS } from "@/modules/alerts/alerts.tokens";
import { webAlertSender } from "@/modules/alerts/adapters/WebAlertSender";
import { AlertLedgerRepository } from "@/modules/alerts/repositories/AlertLedgerRepository";
import { AlertLedgerSystemRepository } from "@/modules/alerts/repositories/AlertLedgerSystemRepository";
import { AlertSettingsRepository } from "@/modules/alerts/repositories/AlertSettingsRepository";
import { createAlertCleanup } from "@/modules/alerts/functions/alert-cleanup";
import { createAlertDeliver } from "@/modules/alerts/functions/alert-deliver";
import { createAlertScan } from "@/modules/alerts/functions/alert-scan";
import type { AlertChannelSenders } from "@/modules/alerts/alerts.types";

@Module({
  imports: [IdentityModule, FieldsModule, WeatherModule, InngestModule],
  controllers: [AlertsController],
  providers: [
    AlertSettingsRepository,
    AlertLedgerRepository,
    AlertLedgerSystemRepository,
    AlertsService,
    AlertDeliveryService,
    { provide: ALERT_CHANNEL_SENDERS, useValue: { web: webAlertSender } satisfies AlertChannelSenders },
    {
      provide: ALERT_FUNCTIONS,
      inject: [INNGEST_CLIENT, AlertDeliveryService, CLOCK],
      useFactory: (client: InngestClient, delivery: AlertDeliveryService, clock: Clock) => [
        createAlertScan(client, { delivery, clock }),
        createAlertDeliver(client, { delivery, clock }),
        createAlertCleanup(client, { delivery, clock }),
      ],
    },
  ],
  exports: [ALERT_FUNCTIONS],
})
export class AlertsModule {}
