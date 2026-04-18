import type { WorkflowGraph } from "@/lib/types/workflow";
import type { BaseNode, Edge } from "@/lib/types/node";
import type { ExecutionValue } from "@/lib/types/execution";

import { runNodeTrigger } from "./trigger-runner";

/**
 * Resolve inputs from edges OR fallback to config
 */
function resolveInputs(
  node: BaseNode,
  edges: Edge[],
  outputs: Record<string, ExecutionValue>
): Record<string, ExecutionValue> {
  const inputs: Record<string, ExecutionValue> = {};

  const incoming = edges.filter((e) => e.target === node.id);

  for (const edge of incoming) {
    const key = edge.targetHandle ?? "input";

    if (key === "images") {
      inputs[key] = [
        ...(inputs[key] as ExecutionValue[] ?? []),
        outputs[edge.source],
      ];
    } else {
      inputs[key] = outputs[edge.source];
    }
  }

  return inputs;
}

export async function executeWorkflowTrigger(
  graph: WorkflowGraph
): Promise<Record<string, ExecutionValue>> {
  const outputs: Record<string, ExecutionValue> = {};

  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  // Init
  graph.nodes.forEach((n) => {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  });

  graph.edges.forEach((e) => {
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    adj.get(e.source)?.push(e.target);
  });

  const queue: string[] = [];

  for (const [nodeId, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(nodeId);
  }

  while (queue.length) {
    const batch = [...queue];
    queue.length = 0;

    await Promise.all(
      batch.map(async (nodeId) => {
        const node = graph.nodes.find((n) => n.id === nodeId)!;

        const inputs = resolveInputs(node, graph.edges, outputs);

        let output: ExecutionValue;

        if (node.type === "TEXT" || node.type === "INPUT") {
          output = node.config.text ?? "";
        } else if (node.type === "UPLOAD_IMAGE") {
          output = node.config.imageUrl ?? null;
        } else if (node.type === "UPLOAD_VIDEO") {
          output = node.config.videoUrl ?? null;
        } else {
          output = await runNodeTrigger(node, inputs);
        }

        outputs[nodeId] = output;

        for (const nei of adj.get(nodeId) ?? []) {
          inDegree.set(nei, (inDegree.get(nei) ?? 0) - 1);

          if (inDegree.get(nei) === 0) {
            queue.push(nei);
          }
        }
      })
    );
  }

  return outputs;
}