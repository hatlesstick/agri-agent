import { Module } from "@nestjs/common";
import { IdentityModule } from "@/modules/identity";
import { AlertsController } from "@/modules/alerts/AlertsController";
import { AlertsService } from "@/modules/alerts/AlertsService";
import { AlertSettingsRepository } from "@/modules/alerts/repositories/AlertSettingsRepository";

@Module({
  imports: [IdentityModule],
  controllers: [AlertsController],
  providers: [AlertSettingsRepository, AlertsService],
})
export class AlertsModule {}
