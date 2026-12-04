"use client";

import type React from "react";
import { useT } from "@/ui/hooks/useT";
import { useTelegramLink } from "@/ui/hooks/useTelegramLink";
import { Button } from "@/ui/atoms/Button";

export const TelegramLink: React.FC = () => {
  const t = useT();
  const link = useTelegramLink();
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm">{t("telegram.link.title")}</span>
      {link.code ? (
        <div className="flex flex-col gap-1 text-sm">
          <code className="rounded-lg bg-brand-wash px-3 py-2 font-semibold tracking-widest">{t("telegram.link.command", { code: link.code.code })}</code>
          <span className="text-ink-soft">{t("telegram.link.expires")}</span>
        </div>
      ) : null}
      {link.failed && <p role="alert" className="text-sm text-stop">{t("telegram.link.failed")}</p>}
      <Button variant="secondary" onClick={link.issue} disabled={link.pending} className="min-h-11 text-sm">
        {t("telegram.link.button")}
      </Button>
    </div>
  );
};
