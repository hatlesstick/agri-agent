"use client";

import { useId, useState, type FormEvent } from "react";
import type { AlertSettings } from "@agri/shared/contracts";
import { useLocale, useT } from "@/ui/hooks/useT";

export function useAlertSettingsForm(settings: AlertSettings, onSave: (settings: AlertSettings) => void) {
  const t = useT();
  const [locale] = useLocale();
  const ids = useId();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [sendAt, setSendAt] = useState(settings.sendAt);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [quietOn, setQuietOn] = useState(settings.quietFrom !== null);
  const [quietFrom, setQuietFrom] = useState(settings.quietFrom ?? "22:00");
  const [quietTo, setQuietTo] = useState(settings.quietTo ?? "07:00");
  const [web, setWeb] = useState(settings.channels.includes("web"));
  const [telegram, setTelegram] = useState(settings.channels.includes("telegram"));

  const channels = [...(web ? ["web" as const] : []), ...(telegram ? ["telegram" as const] : [])];
  const quietText = quietOn ? t("alerts.quietRange", { from: quietFrom, to: quietTo }) : t("alerts.quietNone");
  const summary = t("alerts.summary", { time: sendAt, timezone: timezone.trim(), quiet: quietText });

  function buildSettings(nextEnabled: boolean): AlertSettings {
    return {
      enabled: nextEnabled,
      sendAt,
      timezone: timezone.trim(),
      quietFrom: quietOn ? quietFrom : null,
      quietTo: quietOn ? quietTo : null,
      channels,
      locale,
    };
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (channels.length === 0) return;
    onSave(buildSettings(enabled));
  }

  function toggleEnabled(nextEnabled: boolean) {
    setEnabled(nextEnabled);
    if (nextEnabled && channels.length === 0) return;
    onSave(buildSettings(nextEnabled));
  }

  return {
    t,
    ids,
    enabled,
    toggleEnabled,
    sendAt,
    setSendAt,
    timezone,
    setTimezone,
    quietOn,
    setQuietOn,
    quietFrom,
    setQuietFrom,
    quietTo,
    setQuietTo,
    web,
    setWeb,
    telegram,
    setTelegram,
    channels,
    summary,
    submit,
  };
}
