import { Inject, Injectable, type OnApplicationShutdown } from "@nestjs/common";
import type { BaseCheckpointSaver } from "@langchain/langgraph";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";
import { API_ENV } from "@/config/config.tokens";
import type { ApiEnv } from "@/config/api-env";

export type SprayCheckpointer = BaseCheckpointSaver;

export function createSprayCheckpointer(databaseUrl: string): PostgresSaver {
  return PostgresSaver.fromConnString(databaseUrl);
}

@Injectable()
export class SprayCheckpointStore implements OnApplicationShutdown {
  readonly saver: PostgresSaver;

  constructor(@Inject(API_ENV) env: ApiEnv) {
    this.saver = createSprayCheckpointer(env.DATABASE_URL);
  }

  onApplicationShutdown(): Promise<void> {
    return this.saver.end();
  }
}
