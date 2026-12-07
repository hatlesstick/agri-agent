# MCP server

Stage 2.9a: the API exposes read-only agent tools over the Model Context Protocol at `POST|GET|DELETE /mcp` (Streamable HTTP, stateless: each request gets a fresh server, nothing is stored between requests).

## Status

- **Off by default.** `MCP_ENABLED=1` turns the endpoint on; without it `/mcp` answers 404. Production keeps it off.
- **No authentication yet.** Stage 2.9b adds per-user keys (`identities(mcp)`, hashed) and the `propose*` tools. Until then, do not enable it on a publicly reachable deployment.

## Tools

| Tool | Input | Notes |
|---|---|---|
| `getWeather` | `city` | 48-hour hourly forecast, city-local time |
| `sprayWindow` | `city`, `date` | Decision from fixed rules; `canSpray` and windows are final |
| `sprayOutlook` | `city` | Outlook across forecast days, same rules |
| `searchDocs` | `query` | Passages from the spraying knowledge base with sources |

Field lookups (`fieldId`, `listFields`) need a signed-in user and arrive in 2.9b. The results are the same objects the agent tools return; the model does not recompute them (R1).

## Local check

```bash
MCP_ENABLED=1 AI_MOCK=1 pnpm --filter @agri/api dev
npx @modelcontextprotocol/inspector   # transport: Streamable HTTP, URL: http://localhost:4000/mcp
```

Code: `apps/api/src/modules/mcp/`. Tests: `apps/api/tests/unit/modules/mcp/`, `apps/api/tests/e2e/mcp.e2e.test.ts`.
