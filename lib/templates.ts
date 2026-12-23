import type { WorkflowGraph } from "@/lib/types/workflow";

type Node = WorkflowGraph["nodes"][number];

function node(id: string, type: Node["type"], label: string, x: number, y: number, config: Record<string, unknown> = {}): Node {
  return { id, type, label, config: { ...config, position: { x, y } } } as Node;
}

function edge(source: string, target: string, targetHandle: string) {
  return { id: `${source}-${target}-${targetHandle}`, source, sourceHandle: "output", target, targetHandle };
}

export const TEMPLATES: { name: string; description: string; graph: WorkflowGraph }[] = [
  {
    name: "Compare two models",
    description: "Send one prompt to two models and compare answers, tokens and time",
    graph: {
      nodes: [
        node("prompt", "TEXT", "Prompt", 60, 240, { text: "Explain what a DAG is to a new developer in three sentences." }),
        node("flash", "LLM", "3.8 Flash", 420, 80, { model: "gemini-3.8-flash" }),
        node("lite", "LLM", "3.5 Flash-Lite", 420, 460, { model: "gemini-3.5-flash-lite" }),
      ],
      edges: [edge("prompt", "flash", "user_message"), edge("prompt", "lite", "user_message")],
    },
  },
  {
    name: "Photo to caption",
    description: "Upload a product photo and get a social media caption",
    graph: {
      nodes: [
        node("photo", "UPLOAD_IMAGE", "Product photo", 60, 80),
        node("brief", "TEXT", "Instructions", 60, 360, { text: "Write one short, friendly social media caption for the product in this photo." }),
        node("caption", "LLM", "Caption", 420, 200, { model: "gemini-3.8-flash" }),
      ],
      edges: [edge("photo", "caption", "images"), edge("brief", "caption", "user_message")],
    },
  },
];
