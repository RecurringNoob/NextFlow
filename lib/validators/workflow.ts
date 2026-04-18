import { z } from "zod";
import { nodeSchema } from "./node";
import { findCycle } from "@/lib/execution/toposort";

const edgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  sourceHandle: z.string().nullable().optional().transform(v => v ?? null),
  targetHandle: z.string().nullable().optional().transform(v => v ?? null),
});

export const graphSchema = z
  .object({
    nodes: z.array(nodeSchema),
    edges: z.array(edgeSchema),
  })
  .superRefine((graph, ctx) => {
    // 1. All edge endpoints must reference existing nodes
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

    // 2. No cycles
    const cycle = findCycle(graph.nodes, graph.edges);
    if (cycle.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Workflow contains a cycle involving nodes: ${cycle.join(", ")}`,
        path: ["edges"],
      });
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