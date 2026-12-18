import { defineMcpClientConnection } from "eve/connections";

export default defineMcpClientConnection({
  url: process.env.AGRI_MCP_URL ?? "http://127.0.0.1:3000/mcp",
  description: "agri-agent MCP server: saved fields and spray decisions for the developer's account.",
  auth: {
    getToken: async () => ({ token: process.env.AGRI_MCP_TOKEN ?? "" }),
  },
  tools: { allow: ["listFields", "sprayWindow"] },
});
