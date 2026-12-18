import { defineEvalConfig } from "eve/evals";
import { startStubMcpServer } from "./support/stub-mcp-server.js";

export default defineEvalConfig({
  async setup() {
    const stub = await startStubMcpServer();
    process.env.AGRI_MCP_URL = stub.url;
    return stub;
  },
  async teardown(stub) {
    await stub?.close();
  },
});
