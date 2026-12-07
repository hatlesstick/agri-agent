import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadApiEnv } from "@/config";
import { AppModule } from "@/AppModule";
import { McpKeysService } from "@/modules/identity";
import { McpService } from "@/modules/mcp";

const env = loadApiEnv();
const app = await NestFactory.createApplicationContext(AppModule.register(env), { logger: false });
const userId = await app.get(McpKeysService).resolve(process.env.MCP_STDIO_KEY ?? "");
if (!userId) {
  process.stderr.write("MCP_STDIO_KEY is missing or is not a key issued by `pnpm --filter @agri/api mcp:key`\n");
  await app.close();
  process.exit(1);
}
const server = app.get(McpService).createServer(userId);
const transport = new StdioServerTransport();
transport.onclose = () => {
  void app.close().then(() => process.exit(0));
};
await server.connect(transport);
