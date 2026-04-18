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

// Returns the node IDs that form a cycle, or empty array if none.
export function findCycle(nodes: BaseNode[], edges: Edge[]): string[] {
  const adj: Record<string, string[]> = {};
  nodes.forEach((n) => { adj[n.id] = []; });
  edges.forEach((e) => { adj[e.source].push(e.target); });

  const WHITE = 0, GRAY = 1, BLACK = 2;
  const color: Record<string, number> = {};
  nodes.forEach((n) => { color[n.id] = WHITE; });

  const cycleNodes = new Set<string>();

  function dfs(id: string): boolean {
    color[id] = GRAY;
    for (const neighbor of adj[id]) {
      if (color[neighbor] === GRAY) {
        // Found cycle — mark both ends; caller will mark the path
        cycleNodes.add(neighbor);
        cycleNodes.add(id);
        return true;
      }
      if (color[neighbor] === WHITE && dfs(neighbor)) {
        // Still on the cycle path, keep marking until we close the loop
        if (cycleNodes.has(neighbor)) {
          // We've gone full circle — stop propagating upward
        } else {
          cycleNodes.add(id);
        }
        return true;
      }
    }
    color[id] = BLACK;
    return false;
  }

  for (const node of nodes) {
    if (color[node.id] === WHITE) dfs(node.id);
  }

  return [...cycleNodes];
}