// Expanded NodeType + fixed Edge (adds sourceHandle/targetHandle)

export type NodeType =
  | "TEXT"
  | "UPLOAD_IMAGE"
  | "UPLOAD_VIDEO"
  | "LLM"
  | "CROP_IMAGE"
  | "EXTRACT_FRAME"
  | "INPUT"    // legacy
  | "OUTPUT";  // legacy

export type BaseNode = {
  id: string;
  type: NodeType;
  label: string;
  config: Record<string, any>;
};

export type Edge = {
  id: string;
  source: string;
  sourceHandle: string | null;
  target: string;
  targetHandle: string | null;
};