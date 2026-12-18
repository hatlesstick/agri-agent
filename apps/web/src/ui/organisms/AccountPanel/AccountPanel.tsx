"use client";

import type React from "react";
import { useAccount } from "@/ui/hooks/useAccount";
import { NotificationsPanel } from "@/ui/organisms/NotificationsPanel";
import { AccountMenu } from "@/ui/molecules/AccountMenu";

export const AccountPanel: React.FC = () => {
  const account = useAccount();
  return (
    <div className="flex items-center gap-2">
      <NotificationsPanel enabled={Boolean(account.me?.signedIn)} />
      <AccountMenu
        me={account.me}
        meLoading={account.meLoading}
        providers={account.providers}
        returnTo={account.returnTo}
        authError={account.authError}
        menuOpen={account.menuOpen}
        onToggle={account.toggleMenu}
        onSignOut={() => void account.signOut()}
      />
    </div>
  );
};
