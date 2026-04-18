import { BaseNode, Edge } from "@/lib/types/node";

export function topologicalSort(
  nodes: BaseNode[],
  edges: Edge[]
): string[] {
  const inDegree: Record<string, number> = {};
  const adj: Record<string, string[]> = {};

  nodes.forEach((node) => {
    inDegree[node.id] = 0;
    adj[node.id] = [];
  });

  edges.forEach((edge) => {
    adj[edge.source].push(edge.target);
    inDegree[edge.target]++;
  });

  const queue: string[] = [];

  for (const id in inDegree) {
    if (inDegree[id] === 0) queue.push(id);
  }

  const order: string[] = [];

  while (queue.length) {
    const current = queue.shift()!;
    order.push(current);

    for (const neighbor of adj[current]) {
      inDegree[neighbor]--;
      if (inDegree[neighbor] === 0) {
        queue.push(neighbor);
      }
    }
  }

  return order;
}