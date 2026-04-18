export type NodeType =
  | "INPUT"
  | "LLM"
  | "OUTPUT";

export type BaseNode = {
  id: string;
  type: NodeType;
  label: string;
  config: Record<string, any>;
};
export type Edge = {
  id: string;
  source: string;
  target: string;
};
