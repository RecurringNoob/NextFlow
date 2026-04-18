import { z } from "zod";

export const nodeSchema = z.object({
  id: z.string(),
  type: z.enum(["INPUT", "LLM", "OUTPUT"]),
  label: z.string(),
  config: z.record(z.string(), z.any())

});