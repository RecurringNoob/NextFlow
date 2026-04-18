// lib/execution/slice-graph.ts

import type { WorkflowGraph } from "@/lib/types/workflow";
import type { BaseNode, Edge } from "@/lib/types/node";

/**
 * Given a set of target node IDs, return the minimal subgraph needed to
 * execute them correctly:
 *   - The target nodes themselves
 *   - All transitive upstream ancestors (their inputs must be available)
 *   - Only edges whose source AND target are both in the included set
 *
 * This means a SELECTED run still produces correct outputs — upstream nodes
 * that feed into selected nodes are included automatically.
 */
export function sliceGraph(
  graph: WorkflowGraph,
  targetNodeIds: string[]
): WorkflowGraph {
  const targetSet = new Set(targetNodeIds);

  // Build adjacency in reverse (target → sources) for ancestor traversal
  const parents = new Map<string, string[]>();
  for (const node of graph.nodes) {
    parents.set(node.id, []);
  }
  for (const edge of graph.edges) {
    parents.get(edge.target)?.push(edge.source);
  }

  // BFS/DFS upward from each target to collect all ancestors
  const included = new Set<string>(targetSet);
  const queue = [...targetSet];

  while (queue.length > 0) {
    const nodeId = queue.pop()!;
    for (const parentId of parents.get(nodeId) ?? []) {
      if (!included.has(parentId)) {
        included.add(parentId);
        queue.push(parentId);
      }
    }
  }

  const nodes: BaseNode[] = graph.nodes.filter((n) => included.has(n.id));
  const edges: Edge[] = graph.edges.filter(
    (e) => included.has(e.source) && included.has(e.target)
  );

  return { nodes, edges };
}

/**
 * Determine the RunScope from the requested node IDs vs the full graph.
 * - No nodeIds provided        → FULL
 * - nodeIds.length === 1       → SINGLE
 * - nodeIds.length > 1 and
 *   < total node count         → SELECTED
 * - nodeIds covers all nodes   → FULL (treat as full run)
 */
export function deriveScope(
  graph: WorkflowGraph,
  nodeIds?: string[]
): "FULL" | "SELECTED" | "SINGLE" {
  if (!nodeIds || nodeIds.length === 0) return "FULL";
  if (nodeIds.length === 1) return "SINGLE";
  if (nodeIds.length >= graph.nodes.length) return "FULL";
  return "SELECTED";
}