import type { ReactNode } from "react";

export type ChatScrollerProps = { children: ReactNode; watch: unknown; hasOlder?: boolean; onReachTop?: () => void };
