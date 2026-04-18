import { z } from "zod";

export const nodeSchema = z.object({
  id: z.string(),
  type: z.enum([
    "TEXT",
    "UPLOAD_IMAGE",
    "UPLOAD_VIDEO",
    "LLM",
    "CROP_IMAGE",
    "EXTRACT_FRAME",
    "INPUT",
    "OUTPUT",
  ]),
  label: z.string(),
  config: z.record(z.string(), z.any()),
});