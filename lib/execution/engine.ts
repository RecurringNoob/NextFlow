import { topologicalSort } from "./toposort";
import { runNode } from "./runner";
import type { WorkflowGraph } from "@/lib/types/workflow";
import type { ExecutionValue } from "@/lib/types/execution";

export interface NodeRunMeta {
  status: "SUCCESS" | "FAILED";
  startedAt: Date;
  completedAt: Date;
  durationMs: number;
  inputs: Record<string, ExecutionValue>;
  output: ExecutionValue | null;
  error?: string;
}

export interface ExecutionResult {
  result: Record<string, ExecutionValue>;
  nodeRuns: Record<string, NodeRunMeta>;
  hasFailed: boolean;
}

export async function executeWorkflow(
  graph: WorkflowGraph
): Promise<ExecutionResult> {
  const order = topologicalSort(graph.nodes, graph.edges);
  const outputs: Record<string, ExecutionValue> = {};
  const nodeRuns: Record<string, NodeRunMeta> = {};
  const failedNodes = new Set<string>();

  for (const nodeId of order) {
    const node = graph.nodes.find((n) => n.id === nodeId)!;
    const incomingEdges = graph.edges.filter((e) => e.target === nodeId);

    // Skip if any direct upstream dependency failed
    const hasFailedDep = incomingEdges.some((e) => failedNodes.has(e.source));
    if (hasFailedDep) {
      failedNodes.add(nodeId);
      nodeRuns[nodeId] = {
        status: "FAILED",
        startedAt: new Date(),
        completedAt: new Date(),
        durationMs: 0,
        inputs: {},
        output: null,
        error: "Skipped: upstream node failed",
      };
      continue;
    }

    // Build handle-keyed input map
    const inputs: Record<string, ExecutionValue> = {};
    for (const edge of incomingEdges) {
      const key = edge.targetHandle ?? "input";
      if (key === "images") {
        inputs[key] = [
          ...((inputs[key] as ExecutionValue[]) ?? []),
          outputs[edge.source],
        ];
      } else {
        inputs[key] = outputs[edge.source];
      }
    }

    const startedAt = new Date();
    try {
      const output = await runNode(node, inputs);
      const completedAt = new Date();
      outputs[nodeId] = output;
      nodeRuns[nodeId] = {
        status: "SUCCESS",
        startedAt,
        completedAt,
        durationMs: completedAt.getTime() - startedAt.getTime(),
        inputs,
        output,
      };
    } catch (err) {
      const completedAt = new Date();
      failedNodes.add(nodeId);
      nodeRuns[nodeId] = {
        status: "FAILED",
        startedAt,
        completedAt,
        durationMs: completedAt.getTime() - startedAt.getTime(),
        inputs,
        output: null,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return {
    result: outputs,
    nodeRuns,
    hasFailed: failedNodes.size > 0,
  };
}