"use client";

import type React from "react";
import { useId, useState } from "react";
import type { AlertSettings } from "@agri/shared/contracts";
import { Button } from "@/ui/atoms/Button";
import { TextInput } from "@/ui/atoms/TextInput";
import { useLocale, useT } from "@/ui/hooks/useT";
import { joinSendTime, SEND_HOURS, SEND_MINUTES, splitSendTime } from "@/ui/helpers/send-time";
import type { AlertSettingsFormProps } from "@/ui/organisms/AlertSettings/AlertSettings.types";

const CLOCK_TIMES = Array.from({ length: 48 }, (_, index) => `${String(Math.floor(index / 2)).padStart(2, "0")}:${index % 2 ? "30" : "00"}`);

const selectClass = "min-h-11 rounded-xl border border-rule bg-surface px-3 py-2 text-ink focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-ink";
const sectionClass = "flex flex-col gap-4 rounded-2xl border border-rule bg-surface p-4";
const fieldClass = "flex flex-col gap-1";
const hintClass = "text-sm text-ink-soft";
const legendClass = "px-1 text-sm font-semibold";

export const AlertSettingsForm: React.FC<AlertSettingsFormProps> = ({ settings, saving, saved, saveFailed, onSave }) => {
  const t = useT();
  const [locale] = useLocale();
  const ids = useId();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [sendHour, setSendHour] = useState(splitSendTime(settings.sendAt).hour);
  const [sendMinute, setSendMinute] = useState(splitSendTime(settings.sendAt).minute);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [quietOn, setQuietOn] = useState(settings.quietFrom !== null);
  const [quietFrom, setQuietFrom] = useState(settings.quietFrom ?? "22:00");
  const [quietTo, setQuietTo] = useState(settings.quietTo ?? "07:00");
  const [web, setWeb] = useState(settings.channels.includes("web"));
  const [telegram, setTelegram] = useState(settings.channels.includes("telegram"));

  const sendAt = joinSendTime(sendHour, sendMinute);
  const channels = [...(web ? ["web" as const] : []), ...(telegram ? ["telegram" as const] : [])];
  const quietText = quietOn ? t("alerts.quietRange", { from: quietFrom, to: quietTo }) : t("alerts.quietNone");
  const summary = t("alerts.summary", { time: sendAt, timezone: timezone.trim(), quiet: quietText });

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (channels.length === 0) return;
    const next: AlertSettings = {
      enabled,
      sendAt,
      timezone: timezone.trim(),
      quietFrom: quietOn ? quietFrom : null,
      quietTo: quietOn ? quietTo : null,
      channels,
      locale,
    };
    onSave(next);
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <div className="flex items-start gap-3">
        <input
          id={`${ids}-enable`}
          type="checkbox"
          className="mt-1 size-5 shrink-0"
          checked={enabled}
          aria-describedby={`${ids}-enable-hint`}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={`${ids}-enable`} className="font-semibold">
            {t("alerts.enable")}
          </label>
          <p id={`${ids}-enable-hint`} className={hintClass}>
            {t("alerts.enableHint")}
          </p>
        </div>
      </div>

      <fieldset className={sectionClass}>
        <legend className={legendClass}>{t("alerts.sectionWhen")}</legend>
        <div role="group" aria-labelledby={`${ids}-send-at`} aria-describedby={`${ids}-send-at-hint`} className={fieldClass}>
          <span id={`${ids}-send-at`} className="text-sm">
            {t("alerts.sendAt")}
          </span>
          <div className="flex flex-wrap gap-4">
            <div className={fieldClass}>
              <label htmlFor={`${ids}-send-hour`} className="text-sm">
                {t("alerts.sendHour")}
              </label>
              <select id={`${ids}-send-hour`} className={selectClass} value={sendHour} onChange={(event) => setSendHour(event.target.value)}>
                {SEND_HOURS.map((hour) => (
                  <option key={hour} value={hour}>
                    {hour}
                  </option>
                ))}
              </select>
            </div>
            <div className={fieldClass}>
              <label htmlFor={`${ids}-send-minute`} className="text-sm">
                {t("alerts.sendMinute")}
              </label>
              <select id={`${ids}-send-minute`} className={selectClass} value={sendMinute} onChange={(event) => setSendMinute(event.target.value)}>
                {SEND_MINUTES.map((minute) => (
                  <option key={minute} value={minute}>
                    {minute}
                  </option>
                ))}
              </select>
            </div>
          </div>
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
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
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
            checked={quietOn}
            aria-describedby={`${ids}-quiet-hint`}
            onChange={(event) => setQuietOn(event.target.checked)}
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
        {quietOn ? (
          <div className="flex flex-wrap gap-4">
            <div className={fieldClass}>
              <label htmlFor={`${ids}-quiet-from`} className="text-sm">
                {t("alerts.quietFrom")}
              </label>
              <select id={`${ids}-quiet-from`} className={selectClass} value={quietFrom} onChange={(event) => setQuietFrom(event.target.value)}>
                {CLOCK_TIMES.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
            <div className={fieldClass}>
              <label htmlFor={`${ids}-quiet-to`} className="text-sm">
                {t("alerts.quietTo")}
              </label>
              <select id={`${ids}-quiet-to`} className={selectClass} value={quietTo} onChange={(event) => setQuietTo(event.target.value)}>
                {CLOCK_TIMES.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}
      </fieldset>

      <fieldset className={sectionClass}>
        <legend className={legendClass}>{t("alerts.sectionWhere")}</legend>
        <p className={hintClass}>{t("alerts.channelsHint")}</p>
        <div className="flex items-center gap-3">
          <input id={`${ids}-web`} type="checkbox" className="size-5 shrink-0" checked={web} onChange={(event) => setWeb(event.target.checked)} />
          <label htmlFor={`${ids}-web`} className="text-sm">
            {t("alerts.channel.web")}
          </label>
        </div>
        <div className="flex items-start gap-3">
          <input
            id={`${ids}-telegram`}
            type="checkbox"
            className="mt-1 size-5 shrink-0"
            checked={telegram}
            aria-describedby={`${ids}-telegram-hint`}
            onChange={(event) => setTelegram(event.target.checked)}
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
        {channels.length === 0 ? <p className="text-sm text-stop">{t("alerts.noChannel")}</p> : null}
      </fieldset>

      <p className="text-sm text-ink" aria-live="polite">
        {summary}
      </p>
      <Button type="submit" variant="primary" disabled={saving || channels.length === 0} className="text-sm">
        {t("alerts.save")}
      </Button>
      {saved && !saving ? <p className="text-sm text-ink-soft">{t("alerts.saved")}</p> : null}
      {saveFailed ? (
        <p role="alert" className="text-sm text-stop">
          {t("alerts.error")}
        </p>
      ) : null}
    </form>
  );
};
