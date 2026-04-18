import type { BaseNode } from "./node";

export type NodeType = "INPUT" | "LLM" | "OUTPUT";

export type NodeConfig = Record<string, unknown>;

export type NodeData = BaseNode & {
  config: NodeConfig;
  output?: string | number | null;

  // 🔥 UI handler
  onChange?: (id: string, config: NodeConfig) => void;
};