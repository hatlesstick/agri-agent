const ALLOWED_RETURN_PREFIX = "/authorize";

export function isAllowedReturnTo(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(ALLOWED_RETURN_PREFIX) && !value.startsWith("//");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string);
}

export function renderLoginChooser(returnTo: string): string {
  const query = `returnTo=${encodeURIComponent(returnTo)}`;
  const safe = escapeHtml(query);
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Agri Agent: sign in</title></head>
<body>
<main>
<h1>Sign in to connect the MCP client</h1>
<p>Use the GitHub or Google account you use on Agri Agent.</p>
<p><a href="/api/auth/github/start?${safe}">Sign in with GitHub</a></p>
<p><a href="/api/auth/google/start?${safe}">Sign in with Google</a></p>
</main>
</body>
</html>`;
}
