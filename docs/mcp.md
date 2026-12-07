# MCP server

The API exposes agent tools over the Model Context Protocol at `POST|GET|DELETE /mcp` (Streamable HTTP, stateless: each request gets a fresh server, nothing is kept between requests).

## Status

- **Off by default.** `MCP_ENABLED=1` turns the endpoint on; without it `/mcp` answers 404. Production keeps it off until the owner enables it.
- **Sign in with GitHub or Google.** Clients use OAuth 2.1 (authorization code with PKCE, dynamic client registration, rotating refresh tokens). The sign-in is the account you already use on the site. Only GitHub or Google accounts can connect; anonymous sessions are refused.
- **Consent once per client.** The first time a client asks, the site shows what it asks for and the redirect host. Nothing is issued until you press Allow. Revoking the grant is not in the UI yet.
- **Writes are proposals.** `propose*` tools create a pending action on the `mcp` channel. Nothing changes until the user confirms it in the web app or in Telegram (R2).
- **CLI keys still work** for scripts (`Authorization: Bearer agri_mcp_…`), see below.

## Connect a client

Public address: `https://agri-agent-m.vercel.app/mcp` (the Vercel domain forwards the MCP and OAuth paths to the API).

- **Claude Code:** `claude mcp add --transport http agri https://agri-agent-m.vercel.app/mcp`, then `/mcp` in the session and choose the sign-in.
- **Claude Desktop / claude.ai:** add a custom connector with the URL above and sign in with GitHub or Google when the browser opens.

Browsers reach `/mcp/login` and `/mcp/consent` on the same domain, so the session cookie is first-party.

## Issue a CLI key (scripts)

```bash
pnpm --filter @agri/api mcp:key <user-uuid>
```

The key is printed once. The server stores only its SHA-256 hash (`identities` row with `provider = mcp`). To revoke, delete that row; there is no UI for this yet.

## Tools

| Tool | Input | Notes |
|---|---|---|
| `getWeather` | `city` | 48-hour hourly forecast, city-local time |
| `sprayWindow` | `city` or `fieldId`, `date` | Decision from fixed rules; `canSpray` and windows are final |
| `sprayOutlook` | `city` or `fieldId` | Outlook across forecast days, same rules |
| `searchDocs` | `query` | Passages from the spraying knowledge base with sources |
| `listFields` | — | The user's saved fields: id, name, crop, area |
| `proposeSaveField` | name, crop, lat, lon, areaHa, notes | Awaits confirmation |
| `proposeUpdateField` | `id`, `patch` | Awaits confirmation |
| `proposeDeleteField` | `id` | Awaits confirmation |

The results are the same objects the agent tools return; the model does not recompute them (R1).

## Local check

```bash
MCP_ENABLED=1 AI_MOCK=1 pnpm --filter @agri/api dev
pnpm --filter @agri/api mcp:key <user-uuid>        # use the printed key
npx @modelcontextprotocol/inspector                 # transport: Streamable HTTP, URL: http://localhost:4000/mcp, header Authorization: Bearer <key>
```

Code: `apps/api/src/modules/mcp/`, keys in `apps/api/src/modules/identity/mcp/`. Tests: `apps/api/tests/unit/modules/mcp/`, `apps/api/tests/unit/modules/identity/mcp-keys.test.ts`, `apps/api/tests/e2e/mcp.e2e.test.ts`.

## Not yet (rest of stage 2.9b)

- stdio entry for desktop clients
- resources (fields, documents) and the "check spray window for a field" prompt
- Claude Desktop and Cursor setup steps
