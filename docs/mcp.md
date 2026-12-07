# MCP server

The API exposes agent tools over the Model Context Protocol at `POST|GET|DELETE /mcp` (Streamable HTTP, stateless: each request gets a fresh server, nothing is kept between requests).

## Status

- **Off by default.** `MCP_ENABLED=1` turns the endpoint on; without it `/mcp` answers 404. Production keeps it off until the owner enables it.
- **Sign in with GitHub or Google.** Clients use OAuth 2.1 (authorization code with PKCE, dynamic client registration, rotating refresh tokens). The sign-in is the account you already use on the site. Only GitHub or Google accounts can connect; anonymous sessions are refused.
- **Consent once per client.** The first time a client asks, the site shows what it asks for and the redirect host. Nothing is issued until you press Allow.
- **Disconnect from the site.** Account settings list the connected clients; disconnecting removes the grant and revokes its tokens at once. Reconnecting needs a new consent.
- **Writes are proposals.** `propose*` tools create a pending action on the `mcp` channel. Nothing changes until the user confirms it in the web app or in Telegram (R2).
- **CLI keys still work** for scripts (`Authorization: Bearer agri_mcp_…`) and for the stdio entry, see below.
- **Resources and a prompt** are available to clients that support them: the user's fields, the spraying knowledge base, and `check-spray-window`.

## Connect a client

Public address: `https://agri-agent-m.vercel.app/mcp` (the Vercel domain forwards the MCP and OAuth paths to the API).

- **Claude Code:** `claude mcp add --transport http agri https://agri-agent-m.vercel.app/mcp`, then `/mcp` in the session and choose the sign-in.
- **Claude Desktop / claude.ai:** add a custom connector with the URL above and sign in with GitHub or Google when the browser opens.

Browsers reach `/mcp/login` and `/mcp/consent` on the same domain, so the session cookie is first-party.

## Issue a CLI key (scripts)

```bash
pnpm --filter @agri/api mcp:key <user-uuid>
```

The key is printed once. The server stores only its SHA-256 hash (`identities` row with `provider = mcp`). Account settings show how many keys exist and revoke all of them at once (keys cannot be listed, so there is no per-key revoke yet).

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

### Resources and prompts

| Name | Kind | Content |
|---|---|---|
| `agri://fields` | resource | The signed-in user's fields (id, name, crop, coordinates, area, notes) |
| `agri://docs/{file}` | resource template | Documents of the spraying knowledge base; the list comes from the corpus, the read only accepts corpus file names. Public, not user data |
| `check-spray-window` | prompt | Arguments `fieldId` and optional `date` (default today); asks the agent to call `sprayWindow` and report its result unchanged |

The results are the same objects the agent tools return; the model does not recompute them (R1).

## Local check

```bash
MCP_ENABLED=1 AI_MOCK=1 pnpm --filter @agri/api dev
pnpm --filter @agri/api mcp:key <user-uuid>        # use the printed key
MCP_STDIO_KEY=<printed key> pnpm --silent --filter @agri/api mcp:stdio   # stdio check: reads JSON-RPC from stdin
npx @modelcontextprotocol/inspector                 # transport: Streamable HTTP, URL: http://localhost:4000/mcp, header Authorization: Bearer <key>
```

Code: `apps/api/src/modules/mcp/`, keys in `apps/api/src/modules/identity/mcp/`, connections in `apps/api/src/modules/identity/mcp-connections/`, stdio entry in `apps/api/src/mcp-stdio.ts`. Tests: `apps/api/tests/unit/modules/mcp/`, `apps/api/tests/unit/modules/identity/mcp-keys.test.ts`, `apps/api/tests/unit/modules/identity/mcp-connections/`, `apps/api/tests/e2e/mcp.e2e.test.ts`, `apps/api/tests/e2e/mcp-connections.e2e.test.ts`.

## stdio entry (local clients)

For clients that start a process instead of calling a URL. It runs on the machine that has the repository and the database, and it uses a personal key, so it sees only that user's data.

```bash
claude mcp add agri-local -e MCP_STDIO_KEY=agri_mcp_… -- pnpm --silent --filter @agri/api mcp:stdio
```

- Use `--silent`: plain `pnpm` prints a banner to stdout, which breaks the protocol.
- The process reads `.env` like `dev` does and needs `DATABASE_URL`. It writes nothing to stdout except protocol messages; errors go to stderr.
- A missing or unknown key exits with status 1 and a message on stderr.
- Claude Desktop and Cursor: add the same command and environment in their MCP server settings.
