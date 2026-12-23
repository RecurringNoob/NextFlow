/** True if adding source -> target would create a cycle. */
export function wouldCreateCycle(
  edges: { source: string; target: string }[],
  source: string,
  target: string
): boolean {
  const seen = new Set<string>();
  const stack = [target];

  while (stack.length) {
    const current = stack.pop()!;
    if (current === source) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const e of edges) {
      if (e.source === current) stack.push(e.target);
    }
  }
  return false;
}
