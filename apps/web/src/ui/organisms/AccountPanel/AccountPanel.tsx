"use client";

import type React from "react";
import { useAccount } from "@/ui/hooks/useAccount";
import { useAlertList } from "@/ui/hooks/useAlertList";
import { useForgetMyData } from "@/ui/hooks/useForgetMyData";
import { useMcpConnections } from "@/ui/hooks/useMcpConnections";
import { AlertSettings } from "@/ui/organisms/AlertSettings";
import { AlertsList } from "@/ui/organisms/AlertsList";
import { ForgetMyData } from "@/ui/organisms/ForgetMyData";
import { useLocale, useT } from "@/ui/hooks/useT";
import { AccountMenu } from "@/ui/molecules/AccountMenu";
import { LocaleSwitch } from "@/ui/organisms/LocaleSwitch";
import { McpConnections } from "@/ui/organisms/McpConnections";
import { ThemeSwitch } from "@/ui/organisms/ThemeSwitch";
import { TelegramLink } from "@/ui/organisms/TelegramLink";

export const AccountPanel: React.FC = () => {
  const account = useAccount();
  const forget = useForgetMyData();
  const t = useT();
  const [locale] = useLocale();
  const connections = useMcpConnections(Boolean(account.me?.signedIn && account.menuOpen));
  const alertList = useAlertList(Boolean(account.me?.signedIn));
  const showAlerts = Boolean(account.me?.signedIn) && !alertList.hidden && alertList.list !== null;
  return (
    <AccountMenu
      me={account.me}
      meLoading={account.meLoading}
      providers={account.providers}
      returnTo={account.returnTo}
      authError={account.authError}
      menuOpen={account.menuOpen}
      onToggle={account.toggleMenu}
      onSignOut={() => void account.signOut()}
      unread={showAlerts ? alertList.unread : 0}
      alerts={
        showAlerts && alertList.list ? (
          <AlertsList alerts={alertList.list.alerts} unread={alertList.unread} marking={alertList.marking} onMarkRead={alertList.markRead} />
        ) : undefined
      }
      settings={
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">{t("theme.label")}</span>
            <ThemeSwitch />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">{t("locale.label")}</span>
            <LocaleSwitch />
          </div>
          {account.me?.signedIn ? <TelegramLink /> : null}
          {account.me?.signedIn ? <AlertSettings /> : null}
          {account.me?.signedIn ? (
            <McpConnections
              data={connections.data}
              loading={connections.loading}
              pending={connections.pending}
              failed={connections.failed}
              locale={locale}
              onDisconnect={connections.disconnect}
              onRevokeKeys={connections.revokeKeys}
            />
          ) : null}
          <ForgetMyData pending={forget.pending} failed={forget.failed} result={forget.result} onConfirm={forget.run} />
        </div>
      }
    />
  );
};
