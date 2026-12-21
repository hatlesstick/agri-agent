# 0007: MCP as the only boundary for external agents

## Context
Other AI clients (Claude Desktop, Claude Code) and a separate agent built on Vercel eve need the agent's tools. Each external caller must not get more power than a signed-in user has in the web app.

## Decision
- The API serves MCP at `/mcp` (Streamable HTTP, stateless). It is off by default and enabled with `MCP_ENABLED=1`.
- **Gate 1, identity:** OAuth 2.1 with PKCE, sign-in with GitHub or Google, and consent once per client. A client can be disconnected from the site, which revokes its tokens.
- **Gate 2, writes:** `propose*` tools only create pending actions on the `mcp` channel. Nothing changes until the user approves in the web app or Telegram (ADR 0002).
- The eve agent uses a personal CLI key and an allowlist of read tools (`listFields`, `sprayWindow`); it has no write tools.

## Alternatives considered
- **Expose internal endpoints to eve directly.** Would couple an external runtime to internal routes and bypass consent. Rejected.
- **MCP with a shared API key.** One leaked key would expose every user's data. Rejected; keys are kept only for scripts and are stored hashed.

## Consequences
- An external client sees exactly what the user can see, and writes still need a human.
- Per-key revocation is missing (all CLI keys are revoked together); tracked in tech debt before any second user.
- The MCP surface must be tested against the approval rules, not only against the tools.
