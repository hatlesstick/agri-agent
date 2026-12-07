# MCP login with GitHub / Google (design, proposed)

Status: **approved** by the developer (2026-12-07) with the recommended decisions below; consent step added after the security review. Stage 2.9c in docs/plan-step-2.md.

## Intent
A user connects Claude (Desktop or Claude Code) to agri-agent by signing in with the GitHub or Google account they already use on the site. No key to copy, no secret to store by hand.

## Goals
- Sign in with the existing GitHub / Google login (same accounts, same user rows as the web app).
- Each connection sees only its own user's fields and proposals (R4).
- Standard MCP authorization: protected resource metadata, dynamic client registration, authorization code with PKCE (S256), refresh tokens.
- Tokens stored only as hashes; access tokens expire in 1 hour, refresh tokens in 30 days and rotate on use.

## Non-goals
- A separate user database for MCP. Identity stays in `users` / `identities`.
- Scopes beyond read and propose in this stage.
- Enterprise SSO.

## Anti-goals
- A token that works for a different user, or for a user who is not signed in.
- Passing GitHub or Google access tokens to MCP clients.
- Logging authorization codes, access tokens or refresh tokens.

## Constraints
- The Vercel rewrite only forwards `/api/*`. The session cookie lives on the Vercel domain, so the login must go through that domain.
- MCP SDK 1.32.2 ships the OAuth handlers (authorize, token, register, revoke, metadata, bearer middleware). Use them instead of writing protocol code.
- Anonymous web visitors have a user row but no GitHub or Google identity (see Decisions).
- Telegram and MCP share the database; no JWT (see the backlog item on sessions).

## Approaches

**A. OAuth server inside the API, login through the web session (recommended).**
The API hosts the SDK OAuth handlers. The public origin is the Vercel domain, so `https://agri-agent-m.vercel.app/mcp` is the MCP URL and root paths (`/mcp`, `/authorize`, `/token`, `/register`, `/revoke`, `/.well-known/*`) are rewritten to the API. `/authorize` reads the session cookie. If the cookie belongs to a signed-in user, it issues a code. If not, it sends the browser to `/api/auth/<provider>/start` with `returnTo` set to the authorize URL, and returns after login.
- Trades off: needs root rewrites and a few tables. Reuses the login we already have and keeps cookies first-party.

**B. Keep API keys, add a page that issues them.**
- Trades off: simplest, but the user copies a secret. This is the path the developer asked us to leave.

**C. Pass the GitHub or Google token through to the client.**
- Trades off: no control over scopes or expiry, provider tokens reach clients, breaks when the provider token expires. Rejected.

Recommendation: **A**.

## Parts of the design

- **Discovery.** `/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server`. Issuer is `PUBLIC_APP_ORIGIN`. A request to `/mcp` without a valid token gets `401` with `WWW-Authenticate: Bearer resource_metadata="…"`.
- **Registration.** `/register` (dynamic, public clients, `token_endpoint_auth_method: none`). Clients are stored in `mcp_oauth_clients`.
- **Authorize.** Validates client, redirect URI and PKCE (`S256` only). Without a signed-in user, redirects to login. With one, stores a code (5 minutes, single use, hashed) in `mcp_oauth_codes` and redirects back with `code` and `state`.
- **Token.** `authorization_code` checks the PKCE verifier. `refresh_token` rotates the token. Both write to `mcp_oauth_tokens` (hashed, with kind, user, client, expiry, revoked_at).
- **Bearer check.** `/mcp` resolves the token to a user with the SDK middleware, then the existing MCP server runs as that user. The CLI key from 2.9b still works for scripts.
- **Web.** `next.config.ts` adds root rewrites for the MCP and OAuth paths, pointing at the API.
- **Tests.** Unit: provider, code and token rules, PKCE, expiry, rotation, revocation. E2E: 401 with metadata, register, authorize redirect when signed out, full code exchange when signed in (stubbed session), refresh rotation, wrong user and expired token refused.

## Changes after review
- A consent page is required before the first code for each client (`mcp_oauth_grants`). The security review found that without it any registered client would get a code as soon as a signed-in user opened the authorize link.
- The consent and login pages send `X-Frame-Options: DENY` and `frame-ancestors 'none'`. The consent POST refuses any request whose `Origin` is missing or differs from `PUBLIC_APP_ORIGIN`. The session cookie is `SameSite=Lax`, so cross-site POSTs carry no session.
- The OAuth store lives in the identity module, next to sessions, because it holds identity data and is exempt from the user-first repository rule.
- Protected resource metadata is served at `/.well-known/oauth-protected-resource/mcp` (the SDK mounts it at the resource path).
- `/token` checks PKCE without consuming the code; the code is consumed only by the exchange.

## Decisions (approved)
1. **Who may connect.** Approved: only users with a GitHub or Google identity. Anonymous web visitors have no durable identity and no fields, so a token for them would not be useful and could not be revoked from a known account.
2. **Keep CLI keys for scripts.** Approved: yes, as a fallback until the UI exists.

## Left to the builder (our call, marked)
- Login chooser: a small HTML page on the API with two buttons (GitHub, Google). Our call; it can be replaced later.
- Token lifetimes: 1 hour access, 30 days refresh. Our call.
- To verify first: whether `/api/auth/<provider>/start` reads `returnTo` from the query. The flow cookie stores `returnTo`, but the start route was not read in full.
- Root rewrites could later clash with app pages. Our call: keep the list explicit, no wildcard.
