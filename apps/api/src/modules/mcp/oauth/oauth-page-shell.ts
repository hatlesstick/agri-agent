export type PageLocale = "uk" | "en";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string);
}

export function localeFromCookie(cookieHeader: string | undefined): PageLocale {
  const match = cookieHeader?.match(/(?:^|;\s*)agri-locale=([^;]+)/);
  return match?.[1] === "en" ? "en" : "uk";
}

const STYLE = `
:root {
  color-scheme: light dark;
  --paper: #f3f4ee; --surface: #fbfbf7; --ink: #241d16; --ink-soft: #5b5248;
  --rule: #d9d9cd; --brand: #8fbf4d; --brand-ink: #1b2410; --sky: #2f76b5;
}
@media (prefers-color-scheme: dark) {
  :root {
    --paper: #1b1611; --surface: #241e18; --ink: #f0ebdf; --ink-soft: #b3a999;
    --rule: #3a3229; --sky: #7db3e6;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px 16px;
  background: var(--paper); color: var(--ink);
  font: 400 16px/1.55 Onest, system-ui, sans-serif;
}
.card {
  width: 100%; max-width: 440px; background: var(--surface);
  border: 1px solid var(--rule); border-radius: 20px; overflow: hidden;
}
.band { background: var(--brand); color: var(--brand-ink); padding: 20px 24px 22px; }
.wordmark { font: 700 15px/1 Unbounded, system-ui, sans-serif; letter-spacing: -0.02em; }
.ruler {
  display: grid; grid-template-columns: repeat(17, 1fr); margin-top: 18px; height: 12px;
  border-bottom: 1px solid currentColor;
}
.ruler span { border-left: 1px solid currentColor; height: 6px; }
.ruler span:nth-child(4n + 1) { height: 12px; }
.body { padding: 24px; }
h1 {
  font: 700 26px/1.2 Unbounded, system-ui, sans-serif; letter-spacing: -0.02em;
  margin: 0 0 12px; text-wrap: balance;
}
p { margin: 0 0 12px; color: var(--ink-soft); }
p strong { color: var(--ink); font-weight: 600; }
.actions { display: grid; gap: 12px; margin-top: 24px; }
.button {
  display: inline-flex; align-items: center; justify-content: center; min-height: 44px;
  padding: 10px 18px; border-radius: 12px; border: 1px solid var(--ink);
  font: 600 15px/1 Onest, system-ui, sans-serif; text-decoration: none; color: var(--ink);
  background: transparent; cursor: pointer;
}
.button.primary { background: var(--ink); color: var(--paper); }
button.button { width: 100%; }
:focus-visible { outline: 2px solid var(--sky); outline-offset: 2px; }
`;

export function renderOAuthPage(options: { locale: PageLocale; title: string; body: string }): string {
  return `<!DOCTYPE html>
<html lang="${options.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="same-origin">
<title>${escapeHtml(options.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400..700&family=Unbounded:wght@700&display=swap" rel="stylesheet">
<style>${STYLE}</style>
</head>
<body>
<main class="card">
<header class="band">
<div class="wordmark">Agri Agent</div>
<div class="ruler" aria-hidden="true">${"<span></span>".repeat(17)}</div>
</header>
<section class="body">
${options.body}
</section>
</main>
</body>
</html>`;
}
