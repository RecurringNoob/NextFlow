// lib/validators/run.ts

import { z } from "zod";

export const runWorkflowSchema = z.object({
  // If omitted → FULL run. If provided → SELECTED or SINGLE depending on count.
  nodeIds: z.array(z.string().min(1)).min(1).optional(),
});

export type RunWorkflowInput = z.infer<typeof runWorkflowSchema>;