// trigger.config.ts
import { defineConfig } from "@trigger.dev/sdk";

export default defineConfig({
  project: "nextflow",
  runtime: "node",
  maxDuration: 300, // ✅ REQUIRED (seconds)
});