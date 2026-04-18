import { z } from "zod";
import { nodeSchema } from "./node";
import { findCycle } from "@/lib/execution/toposort";

// ── Handle type registry (mirrors Canvas.tsx — single source of truth for backend) ──

type HandleDataType = "text" | "image" | "video" | "number" | "any";

/**
 * Maps "NODETYPE:handleId" → the data type that handle carries or accepts.
 * Keep in sync with HANDLE_TYPES in Canvas.tsx whenever node types change.
 */
const HANDLE_TYPES: Record<string, HandleDataType> = {
  // source (output) handles
  "TEXT:output": "text",
  "INPUT:output": "text",
  "UPLOAD_IMAGE:output": "image",
  "UPLOAD_VIDEO:output": "video",
  "CROP_IMAGE:output": "image",
  "EXTRACT_FRAME:output": "image",
  "LLM:output": "text",
  // target (input) handles
  "LLM:system_prompt": "text",
  "LLM:user_message": "text",
  "LLM:images": "image",
  "CROP_IMAGE:image_url": "image",
  "CROP_IMAGE:x_percent": "number",
  "CROP_IMAGE:y_percent": "number",
  "CROP_IMAGE:width_percent": "number",
  "CROP_IMAGE:height_percent": "number",
  "EXTRACT_FRAME:video_url": "video",
  "EXTRACT_FRAME:timestamp": "number",
  "OUTPUT:input": "any",
};

/** Same compatibility rules as the frontend — keeps validation behaviour identical. */
function typesCompatible(src: HandleDataType, tgt: HandleDataType): boolean {
  if (src === "any" || tgt === "any") return true;
  if (tgt === "number" && src === "text") return true; // Text node can feed percent fields
  return src === tgt;
}

// ── Schemas ───────────────────────────────────────────────────────────────────

const edgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  sourceHandle: z.string().nullable().optional().transform((v) => v ?? null),
  targetHandle: z.string().nullable().optional().transform((v) => v ?? null),
});

export const graphSchema = z
  .object({
    nodes: z.array(nodeSchema),
    edges: z.array(edgeSchema),
  })
  .superRefine((graph, ctx) => {
    // ── 1. Dangling edge check ──────────────────────────────────────────────
    const nodeIds = new Set(graph.nodes.map((n) => n.id));
    for (const edge of graph.edges) {
      if (!nodeIds.has(edge.source)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Edge "${edge.id}" references unknown source node "${edge.source}"`,
        });
      }
      if (!nodeIds.has(edge.target)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Edge "${edge.id}" references unknown target node "${edge.target}"`,
        });
      }
    }

    // ── 2. Cycle check ──────────────────────────────────────────────────────
    const cycle = findCycle(graph.nodes, graph.edges);
    if (cycle.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Workflow contains a cycle involving nodes: ${cycle.join(", ")}`,
        path: ["edges"],
      });
    }

    // ── 3. Handle type compatibility check ──────────────────────────────────
    // Build a lookup map of nodeId → nodeType for O(1) access
    const nodeTypeMap = new Map<string, string>(
      graph.nodes.map((n) => [n.id, n.type])
    );

    for (const edge of graph.edges) {
      const sourceNodeType = nodeTypeMap.get(edge.source);
      const targetNodeType = nodeTypeMap.get(edge.target);

      // Skip if either node is missing (already reported in check 1)
      if (!sourceNodeType || !targetNodeType) continue;

      const sourceHandleId = edge.sourceHandle ?? "output";
      const targetHandleId = edge.targetHandle ?? "input";

      const srcKey = `${sourceNodeType}:${sourceHandleId}`;
      const tgtKey = `${targetNodeType}:${targetHandleId}`;

      const srcDataType = HANDLE_TYPES[srcKey];
      const tgtDataType = HANDLE_TYPES[tgtKey];

      // Only validate when both handles are in the registry.
      // Unknown handles (e.g. on future node types not yet in the registry) pass through.
      if (srcDataType && tgtDataType && !typesCompatible(srcDataType, tgtDataType)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            `Type mismatch on edge "${edge.id}": ` +
            `"${sourceNodeType}" output (${srcDataType}) cannot connect to ` +
            `"${targetNodeType}:${targetHandleId}" (expects ${tgtDataType})`,
          path: ["edges"],
        });
      }
    }
  });

export const createWorkflowSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
  graph: graphSchema,
});

export const updateWorkflowSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  graph: graphSchema.optional(),
});