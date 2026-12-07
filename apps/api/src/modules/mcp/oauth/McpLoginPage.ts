import { escapeHtml, renderOAuthPage, type PageLocale } from "@/modules/mcp/oauth/oauth-page-shell";

const ALLOWED_RETURN_PREFIX = "/authorize";

export function isAllowedReturnTo(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(ALLOWED_RETURN_PREFIX) && !value.startsWith("//");
}

const COPY = {
  uk: {
    title: "Вхід до Agri Agent",
    heading: "Увійдіть, щоб підключити MCP-клієнта",
    intro: "Використайте той самий акаунт GitHub або Google, яким користуєтесь в Agri Agent.",
    github: "Увійти через GitHub",
    google: "Увійти через Google",
  },
  en: {
    title: "Sign in to Agri Agent",
    heading: "Sign in to connect the MCP client",
    intro: "Use the same GitHub or Google account you use in Agri Agent.",
    github: "Sign in with GitHub",
    google: "Sign in with Google",
  },
} as const;

export function renderLoginChooser(returnTo: string, locale: PageLocale): string {
  const query = `returnTo=${encodeURIComponent(returnTo)}`;
  const safe = escapeHtml(query);
  const copy = COPY[locale];
  return renderOAuthPage({
    locale,
    title: copy.title,
    body: `<h1>${escapeHtml(copy.heading)}</h1>
<p>${escapeHtml(copy.intro)}</p>
<div class="actions">
<a class="button" href="/api/auth/github/start?${safe}">${copy.github}</a>
<a class="button" href="/api/auth/google/start?${safe}">${copy.google}</a>
</div>`,
  });
}
