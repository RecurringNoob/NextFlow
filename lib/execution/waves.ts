/** Group node IDs into waves. Nodes in one wave do not depend on each other. */
export function buildWaves(
  nodes: { id: string }[],
  edges: { source: string; target: string }[]
): string[][] {
  const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const dependents = new Map<string, string[]>(nodes.map((n) => [n.id, []]));

  for (const edge of edges) {
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
    dependents.get(edge.source)?.push(edge.target);
  }

  const waves: string[][] = [];
  let frontier = nodes.filter((n) => inDegree.get(n.id) === 0).map((n) => n.id);

  while (frontier.length > 0) {
    waves.push(frontier);
    const next: string[] = [];
    for (const nodeId of frontier) {
      for (const dep of dependents.get(nodeId) ?? []) {
        const remaining = (inDegree.get(dep) ?? 0) - 1;
        inDegree.set(dep, remaining);
        if (remaining === 0) next.push(dep);
      }
    }
    frontier = next;
  }

  return waves;
}
