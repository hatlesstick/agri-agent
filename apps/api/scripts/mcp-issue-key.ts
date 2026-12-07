import "reflect-metadata";
import { loadDatabaseUrl } from "@/config";
import { LazyDatabase } from "@/database";
import { IdentitiesRepository } from "@/modules/identity";
import { McpKeysService } from "@/modules/identity/mcp/McpKeysService";

const [, , userIdArg] = process.argv;
if (!userIdArg || !/^[0-9a-f-]{36}$/i.test(userIdArg)) {
  process.stderr.write("usage: pnpm --filter @agri/api mcp:key <user-uuid>\n");
  process.exit(2);
}

const database = new LazyDatabase(loadDatabaseUrl());
try {
  const keys = new McpKeysService(new IdentitiesRepository(database));
  const key = await keys.issue(userIdArg);
  process.stdout.write(`${key}\n`);
  process.stderr.write("Shown once: the server keeps only a hash. Revoke by deleting the identities(mcp) row.\n");
} finally {
  await database.close();
}
