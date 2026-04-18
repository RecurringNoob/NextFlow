import { WorkflowGraph } from "@/lib/types/workflow";
import { BaseNode } from "@/lib/types/node";
import { ExecutionValue } from "@/lib/types/execution";
import { topologicalSort } from "./toposort";
import { runNode } from "./runner";

export async function executeWorkflow(
  graph: WorkflowGraph
): Promise<Record<string, ExecutionValue>> {
  const { nodes, edges } = graph;

  const order = topologicalSort(nodes, edges);

  const nodeMap: Record<string, BaseNode> = {};
  nodes.forEach((n) => {
    nodeMap[n.id] = n;
  });

  const outputs: Record<string, ExecutionValue> = {};

  for (const nodeId of order) {
    const node = nodeMap[nodeId];

    const incomingEdges = edges.filter(
      (e) => e.target === nodeId
    );

    const inputValues: ExecutionValue[] = incomingEdges.map(
      (e) => outputs[e.source]
    );

    const result = await runNode(node, inputValues);

    outputs[nodeId] = result;
  }

  return outputs;
}