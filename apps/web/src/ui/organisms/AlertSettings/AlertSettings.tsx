"use client";

import type React from "react";
import { useAlertSettings } from "@/ui/hooks/useAlertSettings";
import { useT } from "@/ui/hooks/useT";
import { AlertSettingsForm } from "@/ui/organisms/AlertSettings/AlertSettingsForm";

export const AlertSettings: React.FC = () => {
  const t = useT();
  const alerts = useAlertSettings();
  if (alerts.hidden) return null;
  if (alerts.loading) return <p className="text-sm text-ink-soft">{t("alerts.loading")}</p>;
  if (alerts.failed || !alerts.settings) return <p role="alert" className="text-sm text-stop">{t("alerts.error")}</p>;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{t("alerts.title")}</h3>
      <AlertSettingsForm
        key={JSON.stringify(alerts.settings)}
        settings={alerts.settings}
        saving={alerts.saving}
        saved={alerts.saved}
        saveFailed={alerts.saveFailed}
        onSave={alerts.save}
      />
    </section>
  );
};
