"use client";

import type React from "react";
import { useState } from "react";
import type { AlertSettings } from "@agri/shared/contracts";
import { Button } from "@/ui/atoms/Button";
import { TextInput } from "@/ui/atoms/TextInput";
import { useLocale, useT } from "@/ui/hooks/useT";
import type { AlertSettingsFormProps } from "@/ui/organisms/AlertSettings/AlertSettings.types";

const SEND_TIMES = Array.from({ length: 32 }, (_, index) => {
  const minutes = 4 * 60 + index * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

const CLOCK_TIMES = Array.from({ length: 48 }, (_, index) => `${String(Math.floor(index / 2)).padStart(2, "0")}:${index % 2 ? "30" : "00"}`);

const selectClass = "min-h-11 rounded-xl border border-rule bg-surface px-3 py-2 text-ink focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-ink";

export const AlertSettingsForm: React.FC<AlertSettingsFormProps> = ({ settings, saving, saved, saveFailed, onSave }) => {
  const t = useT();
  const [locale] = useLocale();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [sendAt, setSendAt] = useState(settings.sendAt);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [quietOn, setQuietOn] = useState(settings.quietFrom !== null);
  const [quietFrom, setQuietFrom] = useState(settings.quietFrom ?? "22:00");
  const [quietTo, setQuietTo] = useState(settings.quietTo ?? "07:00");
  const [web, setWeb] = useState(settings.channels.includes("web"));
  const [telegram, setTelegram] = useState(settings.channels.includes("telegram"));

  const channels = [...(web ? ["web" as const] : []), ...(telegram ? ["telegram" as const] : [])];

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
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>{t("alerts.enable")}</span>
        <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>{t("alerts.sendAt")}</span>
        <select className={selectClass} value={sendAt} onChange={(event) => setSendAt(event.target.value)}>
          {SEND_TIMES.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>{t("alerts.timezone")}</span>
        <TextInput value={timezone} onChange={(event) => setTimezone(event.target.value)} required maxLength={64} className="max-w-48" />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>{t("alerts.quiet")}</span>
        <input type="checkbox" checked={quietOn} onChange={(event) => setQuietOn(event.target.checked)} />
      </label>
      {quietOn ? (
        <div className="flex flex-wrap gap-3 text-sm">
          <label className="flex items-center gap-2">
            <span>{t("alerts.quietFrom")}</span>
            <select className={selectClass} value={quietFrom} onChange={(event) => setQuietFrom(event.target.value)}>
              {CLOCK_TIMES.map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span>{t("alerts.quietTo")}</span>
            <select className={selectClass} value={quietTo} onChange={(event) => setQuietTo(event.target.value)}>
              {CLOCK_TIMES.map((time) => (
                <option key={time} value={time}>
                  {time}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : null}
      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="mb-1">{t("alerts.channels")}</legend>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={web} onChange={(event) => setWeb(event.target.checked)} />
          <span>{t("alerts.channel.web")}</span>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={telegram} onChange={(event) => setTelegram(event.target.checked)} />
          <span>{t("alerts.channel.telegram")}</span>
          <span className="text-ink-soft">{t("alerts.telegramHint")}</span>
        </label>
        {channels.length === 0 ? <p className="text-stop">{t("alerts.noChannel")}</p> : null}
      </fieldset>
      <Button type="submit" variant="secondary" disabled={saving || channels.length === 0} className="text-sm">
        {t("alerts.save")}
      </Button>
      {saved && !saving ? <p className="text-sm text-ink-soft">{t("alerts.saved")}</p> : null}
      {saveFailed ? <p role="alert" className="text-sm text-stop">{t("alerts.error")}</p> : null}
    </form>
  );
};
