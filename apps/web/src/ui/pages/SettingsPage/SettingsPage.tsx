"use client";

import type React from "react";
import { useAccount } from "@/ui/hooks/useAccount";
import { useForgetMyData } from "@/ui/hooks/useForgetMyData";
import { useLocale, useT } from "@/ui/hooks/useT";
import { useMcpConnections } from "@/ui/hooks/useMcpConnections";
import { SettingRow } from "@/ui/molecules/SettingRow";
import { AccountPanel } from "@/ui/organisms/AccountPanel";
import { AlertSettings } from "@/ui/organisms/AlertSettings";
import { ForgetMyData } from "@/ui/organisms/ForgetMyData";
import { LocaleSwitch } from "@/ui/organisms/LocaleSwitch";
import { McpConnections } from "@/ui/organisms/McpConnections";
import { TelegramLink } from "@/ui/organisms/TelegramLink";
import { ThemeSwitch } from "@/ui/organisms/ThemeSwitch";
import { QueryProvider } from "@/ui/organisms/QueryProvider";
import type { SettingsSection } from "@/ui/templates/SettingsTemplate";
import { AppShell } from "@/ui/templates/AppShell";
import { SettingsTemplate } from "@/ui/templates/SettingsTemplate";

const SettingsBody: React.FC = () => {
  const t = useT();
  const [locale] = useLocale();
  const account = useAccount();
  const forget = useForgetMyData();
  const signedIn = Boolean(account.me?.signedIn);
  const connections = useMcpConnections(signedIn);

  const sections: SettingsSection[] = [
    {
      id: "account",
      title: t("settings.section.account"),
      children: (
        <div className="flex flex-col gap-3">
          <SettingRow label={t("theme.label")}>
            <ThemeSwitch />
          </SettingRow>
          <SettingRow label={t("locale.label")}>
            <LocaleSwitch />
          </SettingRow>
        </div>
      ),
    },
    ...(signedIn
      ? [
          { id: "alerts", title: t("alerts.title"), children: <AlertSettings /> },
          {
            id: "connections",
            title: t("settings.section.connections"),
            children: (
              <div className="flex flex-col gap-6">
                <TelegramLink />
                <McpConnections
                  data={connections.data}
                  loading={connections.loading}
                  pending={connections.pending}
                  failed={connections.failed}
                  locale={locale}
                  onDisconnect={connections.disconnect}
                  onRevokeKeys={connections.revokeKeys}
                />
              </div>
            ),
          },
        ]
      : []),
    {
      id: "privacy",
      title: t("settings.section.privacy"),
      children: <ForgetMyData pending={forget.pending} failed={forget.failed} result={forget.result} onConfirm={forget.run} />,
    },
  ];

  return (
    <AppShell
      account={<AccountPanel />}
      chat={null}
      main={<SettingsTemplate title={t("nav.settings")} navLabel={t("settings.sections")} sections={sections} />}
    />
  );
};

export const SettingsPage: React.FC = () => (
  <QueryProvider>
    <SettingsBody />
  </QueryProvider>
);
