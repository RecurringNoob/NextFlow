import type { BaseNode } from "@/lib/types/node";
import type { ExecutionValue } from "@/lib/types/execution";

/** Edge value wins; falls back to config field of the same name */
function resolve(
  inputs: Record<string, ExecutionValue>,
  config: Record<string, any>,
  handleId: string
): ExecutionValue {
  if (handleId in inputs) return inputs[handleId];
  return config[handleId] ?? null;
}

export async function runNode(
  node: BaseNode,
  inputs: Record<string, ExecutionValue>
): Promise<ExecutionValue> {
  switch (node.type) {
    // ── Static value nodes ──────────────────────────────────────────
    case "TEXT":
    case "INPUT":
      return node.config.text ?? "";

    case "UPLOAD_IMAGE":
      return node.config.imageUrl ?? null;

    case "UPLOAD_VIDEO":
      return node.config.videoUrl ?? null;

    case "OUTPUT":
      return inputs["input"] ?? null;

    // ── Stub: replace with Trigger.dev task ─────────────────────────
    case "LLM": {
      const model = node.config.model ?? "gemini-2.0-flash";
      const userMessage = resolve(inputs, node.config, "user_message");
      const systemPrompt = resolve(inputs, node.config, "system_prompt");
      // TODO: wire real Gemini call via Trigger.dev task
      return `[LLM stub] model=${model} system="${systemPrompt}" prompt="${userMessage}"`;
    }

    case "CROP_IMAGE": {
      const imageUrl = resolve(inputs, node.config, "image_url");
      const x = resolve(inputs, node.config, "x_percent") ?? 0;
      const y = resolve(inputs, node.config, "y_percent") ?? 0;
      const w = resolve(inputs, node.config, "width_percent") ?? 100;
      const h = resolve(inputs, node.config, "height_percent") ?? 100;
      // TODO: wire FFmpeg crop via Trigger.dev task
      return `[CROP stub] image=${imageUrl} x=${x}% y=${y}% w=${w}% h=${h}%`;
    }

    case "EXTRACT_FRAME": {
      const videoUrl = resolve(inputs, node.config, "video_url");
      const timestamp = resolve(inputs, node.config, "timestamp") ?? 0;
      // TODO: wire FFmpeg frame extraction via Trigger.dev task
      return `[FRAME stub] video=${videoUrl} t=${timestamp}`;
    }

    default:
      throw new Error(`Unknown node type: ${(node as any).type}`);
  }
}