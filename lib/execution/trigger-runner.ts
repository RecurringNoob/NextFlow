import { tasks } from "@/lib/trigger";
import { llmTask } from "./trigger-tasks/llm";
import { cropImageTask } from "./trigger-tasks/crop-image";
import { extractFrameTask } from "./trigger-tasks/extract-frame";

import type { BaseNode } from "@/lib/types/node";
import type { ExecutionValue } from "@/lib/types/execution";

export async function runNodeTrigger(
  node: BaseNode,
  inputs: Record<string, ExecutionValue>
): Promise<ExecutionValue> {
  switch (node.type) {
    case "LLM": {
      await tasks.trigger(llmTask.id, {
        model: node.config.model,
        systemPrompt: inputs.system_prompt,
        userMessage: inputs.user_message,
        images: inputs.images,
      });

      return "LLM task started"; // placeholder
    }

    case "CROP_IMAGE": {
      await tasks.trigger(cropImageTask.id, inputs);
      return "Crop task started";
    }

    case "EXTRACT_FRAME": {
      await tasks.trigger(extractFrameTask.id, inputs);
      return "Extract task started";
    }

    default:
      throw new Error(`Unsupported node type: ${node.type}`);
  }
}