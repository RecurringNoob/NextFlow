import { BaseNode } from "@/lib/types/node";
import { ExecutionValue } from "@/lib/types/execution";

export async function runNode(
  node: BaseNode,
  inputs: ExecutionValue[]
): Promise<ExecutionValue> {
  switch (node.type) {
    case "INPUT":
      return node.config.text as ExecutionValue;

    case "LLM":
      return runLLM(node, inputs);

    case "OUTPUT":
      return inputs[0] ?? null;

    default:
      throw new Error("Unknown node type");
  }
}

async function runLLM(
  node: BaseNode,
  inputs: ExecutionValue[]
): Promise<ExecutionValue> {
  const promptTemplate = node.config.prompt as string;

  const inputText = (inputs[0] ?? "") as string;
  const prompt = promptTemplate.replace("{{input}}", inputText);

  return `LLM Output for: ${prompt}`;
}