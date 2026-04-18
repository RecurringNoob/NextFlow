import { z } from "zod";
import { nodeSchema } from "./node";

export const graphSchema = z.object({
  nodes: z.array(nodeSchema),
  edges: z.array(
    z.object({
      id: z.string(),
      source: z.string(),
      target: z.string(),
    })
  ),
});;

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