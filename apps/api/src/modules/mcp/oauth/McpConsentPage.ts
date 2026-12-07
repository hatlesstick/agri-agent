function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string);
}

export type ConsentView = {
  clientName: string;
  redirectHost: string;
  params: Array<[string, string]>;
  action: string;
  cancelUrl: string;
};

export function renderConsentPage(view: ConsentView): string {
  const hidden = view.params.map(([key, value]) => `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(value)}">`).join("");
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Agri Agent: allow access</title></head>
<body>
<main>
<h1>Allow ${escapeHtml(view.clientName)} to use Agri Agent?</h1>
<p>The client will get access to your fields and weather tools, and it can send proposals that you confirm in the app.</p>
<p>After you allow, the client returns to <strong>${escapeHtml(view.redirectHost)}</strong>.</p>
<form method="post" action="${escapeHtml(view.action)}">
${hidden}
<button type="submit" name="decision" value="allow">Allow</button>
<a href="${escapeHtml(view.cancelUrl)}">Cancel</a>
</form>
</main>
</body>
</html>`;
}
