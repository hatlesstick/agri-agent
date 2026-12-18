"use client";

import type React from "react";
import { useAccount } from "@/ui/hooks/useAccount";
import { useAlertList } from "@/ui/hooks/useAlertList";
import { AlertsList } from "@/ui/organisms/AlertsList";
import { AccountMenu } from "@/ui/molecules/AccountMenu";

export const AccountPanel: React.FC = () => {
  const account = useAccount();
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
    />
  );
};
