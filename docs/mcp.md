# MCP server

The API exposes agent tools over the Model Context Protocol at `POST|GET|DELETE /mcp` (Streamable HTTP, stateless: each request gets a fresh server, nothing is kept between requests).

## Status

- **Off by default.** `MCP_ENABLED=1` turns the endpoint on; without it `/mcp` answers 404. Production keeps it off.
- **Per-user keys.** Every request needs `Authorization: Bearer agri_mcp_…`. Without a valid key the answer is 401. The key resolves to one user, so field tools only see that user's data (R4).
- **Writes are proposals.** `propose*` tools create a pending action on the `mcp` channel. Nothing changes until the user confirms it in the web app or in Telegram (R2).

## Issue a key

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
