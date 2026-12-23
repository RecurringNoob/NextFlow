import type { BaseNode } from "./node";

// ✅ FIX: Complete NodeType union matching all 8 backend types
export type NodeType =
  | "TEXT"
  | "INPUT"
  | "OUTPUT"
  | "LLM"
  | "UPLOAD_IMAGE"
  | "UPLOAD_VIDEO"
  | "CROP_IMAGE"
  | "EXTRACT_FRAME";

export type NodeConfig = Record<string, unknown>;

export type NodeData = BaseNode & {
  config: NodeConfig;
  output?: string | number | null;
  /** Short note about the last run, e.g. "cached" or "120 tokens". Not saved. */
  runInfo?: string;
  /**
   * Injected by Canvas.displayNodes — list of targetHandle IDs that have
   * an incoming edge. Nodes use this to switch between editable fields
   * and read-only "wired" pills.
   */
  connectedHandles?: string[];
  /**
   * Callback injected by Canvas to update a node's config in React Flow
   * state. Never persisted to the DB directly — the auto-save effect
   * reads from node.data.config.
   */
  onChange?: (id: string, config: NodeConfig) => void;
};