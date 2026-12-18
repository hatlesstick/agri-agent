import type React from "react";
import { CircleUser, Settings } from "lucide-react";
import { Button } from "@/ui/atoms/Button";
import { Skeleton } from "@/ui/atoms/Skeleton";
import { Icon } from "@/ui/atoms/Icon";
import { ProviderIcon } from "@/ui/atoms/ProviderIcon";
import { SIGN_IN_KEY, signInHref, type SignInProvider } from "@/ui/helpers/account";
import { useT } from "@/ui/hooks/useT";
import type { AccountMenuProps } from "./AccountMenu.types";

const PROVIDER_NAME: Record<SignInProvider, string> = { github: "GitHub", google: "Google" };

export const AccountMenu: React.FC<AccountMenuProps> = ({ me, meLoading = false, providers, returnTo, authError, menuOpen, onToggle, onSignOut, alerts, unread = 0 }) => {
  const t = useT();
  const signedIn = me?.signedIn === true;
  const initials = me?.displayName?.trim().charAt(0).toUpperCase() ?? "";
  return (
    <div data-account-menu className="relative flex items-center gap-3">
      {authError && (
        <p role="alert" className="text-sm text-stop">
          {authError}
        </p>
      )}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label={t("account.menu")}
        onClick={onToggle}
        className="relative grid size-11 place-items-center overflow-hidden rounded-full border border-rule bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky"
      >
        {meLoading ? (
          <Skeleton className="size-full rounded-full" />
        ) : signedIn && me.avatarUrl ? (
          <img src={me.avatarUrl} alt="" width={44} height={44} className="size-full object-cover" />
        ) : signedIn && initials ? (
          <span className="font-display text-base font-bold">{initials}</span>
        ) : (
          <Icon icon={CircleUser} size={22} />
        )}
        {unread > 0 ? (
          <span data-testid="alerts-unread-badge" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-stop px-1 text-center text-xs font-semibold leading-5 text-paper">
            {unread}
          </span>
        ) : null}
      </button>
      {menuOpen && (
        <div role="dialog" aria-label={t("account.menu")} className="absolute right-0 top-14 z-10 flex w-72 flex-col gap-3 rounded-2xl border border-rule bg-surface p-3">
          {signedIn ? (
            <>
              <p className="font-semibold">{me.displayName ?? t("account.signedInAs")}</p>
              <p className="text-sm text-ink-soft">
                {t("account.signedInWith")}: {me.providers.filter((p) => p === "github" || p === "google").map((p) => PROVIDER_NAME[p as SignInProvider]).join(", ") || "—"}
              </p>
              <Button variant="secondary" onClick={onSignOut}>
                {t("account.signOut")}
              </Button>
            </>
          ) : providers.length === 0 ? (
            <p className="text-sm text-ink-soft">{t("account.unavailable")}</p>
          ) : (
            <>
              <p className="font-semibold">{t("account.guestTitle")}</p>
              <p className="text-sm text-ink-soft">{t("account.guestNote")}</p>
            {providers.map((provider) => (
              <a
                key={provider}
                href={signInHref(provider, returnTo)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-ink px-4 font-semibold text-ink hover:bg-brand-wash focus-visible:outline-2 focus-visible:outline-sky"
              >
                <ProviderIcon provider={provider} />
                {t(SIGN_IN_KEY[provider])}
              </a>
            ))}
            </>
          )}
          <a
            href="/settings"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-ink hover:bg-brand-wash focus-visible:outline-2 focus-visible:outline-sky"
          >
            <Icon icon={Settings} size={18} />
            {t("account.settings")}
          </a>
          {alerts ? <div className="border-t border-rule pt-3">{alerts}</div> : null}
        </div>
      )}
    </div>
  );
};
