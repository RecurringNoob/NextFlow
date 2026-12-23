import type { Node, Edge } from "reactflow";
import type { NodeData } from "@/lib/types/ui";

/** The part of the canvas that is saved and can be undone. */
export function serializeGraph(nodes: Node<NodeData>[], edges: Edge[]) {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.data.type,
      label: n.data.label,
      config: { ...n.data.config, position: n.position },
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle ?? null,
      target: e.target,
      targetHandle: e.targetHandle ?? null,
    })),
  };
}

export function historyShortcut(e: {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}): "undo" | "redo" | null {
  if (!(e.ctrlKey || e.metaKey)) return null;
  const key = e.key.toLowerCase(); // Shift makes the key "Z"
  if (key === "z") return e.shiftKey ? "redo" : "undo";
  return null;
}
