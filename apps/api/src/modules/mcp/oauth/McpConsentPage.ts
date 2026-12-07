import { escapeHtml, renderOAuthPage, type PageLocale } from "@/modules/mcp/oauth/oauth-page-shell";

export type ConsentView = {
  clientName: string;
  redirectHost: string;
  params: Array<[string, string]>;
  action: string;
  cancelUrl: string;
  locale: PageLocale;
};

const COPY = {
  uk: {
    title: "Дозволити доступ до Agri Agent",
    heading: (client: string) => `Дозволити ${client} доступ до Agri Agent?`,
    scope: "Клієнт зможе читати ваші поля та погоду. Пропозиції він може надіслати, але вносите їх тільки ви в застосунку.",
    returns: (host: string) => `Після дозволу клієнт повернеться на <strong>${host}</strong>.`,
    allow: "Дозволити",
    cancel: "Скасувати",
  },
  en: {
    title: "Allow access to Agri Agent",
    heading: (client: string) => `Allow ${client} to use Agri Agent?`,
    scope: "The client can read your fields and the weather. It can send proposals, and you confirm them in the app.",
    returns: (host: string) => `After you allow, the client returns to <strong>${host}</strong>.`,
    allow: "Allow",
    cancel: "Cancel",
  },
} as const;

export function renderConsentPage(view: ConsentView): string {
  const copy = COPY[view.locale];
  const hidden = view.params.map(([key, value]) => `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(value)}">`).join("");
  return renderOAuthPage({
    locale: view.locale,
    title: copy.title,
    body: `<h1>${escapeHtml(copy.heading(view.clientName))}</h1>
<p>${escapeHtml(copy.scope)}</p>
<p>${copy.returns(escapeHtml(view.redirectHost))}</p>
<form method="post" action="${escapeHtml(view.action)}">
${hidden}
<div class="actions">
<button class="button primary" type="submit" name="decision" value="allow">${copy.allow}</button>
<a class="button" href="${escapeHtml(view.cancelUrl)}">${copy.cancel}</a>
</div>
</form>`,
  });
}
