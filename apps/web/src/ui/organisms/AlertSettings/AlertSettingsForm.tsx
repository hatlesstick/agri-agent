"use client";

import type React from "react";
import { Button } from "@/ui/atoms/Button";
import { Switch } from "@/ui/atoms/Switch";
import { TextInput } from "@/ui/atoms/TextInput";
import { useAlertSettingsForm } from "@/ui/hooks/useAlertSettingsForm";
import type { AlertSettingsFormProps } from "@/ui/organisms/AlertSettings/AlertSettings.types";

const timeClass = "min-h-11 rounded-xl border border-rule bg-surface px-3 py-2 text-ink focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-sky";
const sectionClass = "flex flex-col gap-4 rounded-2xl border border-rule bg-surface p-4";
const fieldClass = "flex flex-col gap-1";
const hintClass = "text-sm text-ink-soft";
const legendClass = "px-1 text-sm font-semibold";

export const AlertSettingsForm: React.FC<AlertSettingsFormProps> = ({ settings, saving, saved, saveFailed, onSave }) => {
  const form = useAlertSettingsForm(settings, onSave);
  const { t, ids } = form;

  return (
    <form className="flex flex-col gap-4" onSubmit={form.submit}>
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-rule bg-surface p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={`${ids}-enable`} className="font-semibold">
            {t("alerts.enable")}
          </label>
          <p id={`${ids}-enable-hint`} className={hintClass}>
            {form.enabled ? form.summary : t("alerts.offHint")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-sm text-ink-soft">{form.enabled ? t("alerts.statusOn") : t("alerts.statusOff")}</span>
          <Switch id={`${ids}-enable`} checked={form.enabled} describedBy={`${ids}-enable-hint`} onCheckedChange={form.toggleEnabled} />
        </div>
      </div>

      {form.enabled ? (
        <>
          <fieldset className={sectionClass}>
            <legend className={legendClass}>{t("alerts.sectionWhen")}</legend>
            <div className={fieldClass}>
              <label htmlFor={`${ids}-send-at`} className="text-sm">
                {t("alerts.sendAt")}
              </label>
              <input
                id={`${ids}-send-at`}
                type="time"
                step={900}
                required
                className={timeClass}
                value={form.sendAt}
                aria-describedby={`${ids}-send-at-hint`}
                onChange={(event) => form.setSendAt(event.target.value)}
              />
              <p id={`${ids}-send-at-hint`} className={hintClass}>
                {t("alerts.sendAtHint")}
              </p>
            </div>
            <div className={fieldClass}>
              <label htmlFor={`${ids}-timezone`} className="text-sm">
                {t("alerts.timezone")}
              </label>
              <TextInput
                id={`${ids}-timezone`}
                value={form.timezone}
                onChange={(event) => form.setTimezone(event.target.value)}
                required
                maxLength={64}
                aria-describedby={`${ids}-timezone-hint`}
              />
              <p id={`${ids}-timezone-hint`} className={hintClass}>
                {t("alerts.timezoneHint")}
              </p>
            </div>
          </fieldset>

          <fieldset className={sectionClass}>
            <legend className={legendClass}>{t("alerts.sectionQuiet")}</legend>
            <div className="flex items-start gap-3">
              <input
                id={`${ids}-quiet`}
                type="checkbox"
                className="mt-1 size-5 shrink-0"
                checked={form.quietOn}
                aria-describedby={`${ids}-quiet-hint`}
                onChange={(event) => form.setQuietOn(event.target.checked)}
              />
              <div className="flex flex-col gap-1">
                <label htmlFor={`${ids}-quiet`} className="text-sm">
                  {t("alerts.quiet")}
                </label>
                <p id={`${ids}-quiet-hint`} className={hintClass}>
                  {t("alerts.quietHint")}
                </p>
              </div>
            </div>
            {form.quietOn ? (
              <div className="flex flex-wrap gap-4">
                <div className={fieldClass}>
                  <label htmlFor={`${ids}-quiet-from`} className="text-sm">
                    {t("alerts.quietFrom")}
                  </label>
                  <input
                    id={`${ids}-quiet-from`}
                    type="time"
                    step={900}
                    required
                    className={timeClass}
                    value={form.quietFrom}
                    onChange={(event) => form.setQuietFrom(event.target.value)}
                  />
                </div>
                <div className={fieldClass}>
                  <label htmlFor={`${ids}-quiet-to`} className="text-sm">
                    {t("alerts.quietTo")}
                  </label>
                  <input
                    id={`${ids}-quiet-to`}
                    type="time"
                    step={900}
                    required
                    className={timeClass}
                    value={form.quietTo}
                    onChange={(event) => form.setQuietTo(event.target.value)}
                  />
                </div>
              </div>
            ) : null}
          </fieldset>

          <fieldset className={sectionClass}>
            <legend className={legendClass}>{t("alerts.sectionWhere")}</legend>
            <p className={hintClass}>{t("alerts.channelsHint")}</p>
            <div className="flex items-center gap-3">
              <input id={`${ids}-web`} type="checkbox" className="size-5 shrink-0" checked={form.web} onChange={(event) => form.setWeb(event.target.checked)} />
              <label htmlFor={`${ids}-web`} className="text-sm">
                {t("alerts.channel.web")}
              </label>
            </div>
            <div className="flex items-start gap-3">
              <input
                id={`${ids}-telegram`}
                type="checkbox"
                className="mt-1 size-5 shrink-0"
                checked={form.telegram}
                aria-describedby={`${ids}-telegram-hint`}
                onChange={(event) => form.setTelegram(event.target.checked)}
              />
              <div className="flex flex-col gap-1">
                <label htmlFor={`${ids}-telegram`} className="text-sm">
                  {t("alerts.channel.telegram")}
                </label>
                <p id={`${ids}-telegram-hint`} className={hintClass}>
                  {t("alerts.telegramHint")}
                </p>
              </div>
            </div>
            {form.channels.length === 0 ? <p className="text-sm text-stop">{t("alerts.noChannel")}</p> : null}
          </fieldset>

          <Button type="submit" variant="primary" disabled={saving || form.channels.length === 0} className="text-sm">
            {t("alerts.save")}
          </Button>
        </>
      ) : null}

      {saved && !saving ? <p className="text-sm text-ink-soft">{t("alerts.saved")}</p> : null}
      {saveFailed ? (
        <p role="alert" className="text-sm text-stop">
          {t("alerts.error")}
        </p>
      ) : null}
    </form>
  );
};
