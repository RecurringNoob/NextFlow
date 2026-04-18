// lib/execution/trigger-tasks/orchestrator.ts

import { task, wait } from "@trigger.dev/sdk";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

import type { WorkflowGraph } from "@/lib/types/workflow";
import type { BaseNode, Edge } from "@/lib/types/node";
import type { ExecutionValue } from "@/lib/types/execution";

// ---------------------------------------------------------------------------
// Input resolution
// ---------------------------------------------------------------------------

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
        ...((inputs[key] as ExecutionValue[]) ?? []),
        outputs[edge.source],
      ];
    } else {
      inputs[key] = outputs[edge.source];
    }
  }

  // Fallback to node config for any handle not satisfied by an edge
  for (const [k, v] of Object.entries(node.config)) {
    if (!(k in inputs)) inputs[k] = v;
  }

  return inputs;
}

// ---------------------------------------------------------------------------
// Single-node execution (delegates to sub-tasks via triggerAndWait)
// ---------------------------------------------------------------------------

async function executeNode(
  node: BaseNode,
  inputs: Record<string, ExecutionValue>
): Promise<ExecutionValue> {
  switch (node.type) {
    case "TEXT":
    case "INPUT":
      return node.config.text ?? "";

    case "UPLOAD_IMAGE":
      return node.config.imageUrl ?? null;

    case "UPLOAD_VIDEO":
      return node.config.videoUrl ?? null;

    case "OUTPUT":
      return inputs["input"] ?? null;

    case "LLM": {
      const { llmTask } = await import("./llm");
      const handle = await llmTask.triggerAndWait({
        model: String(inputs["model"] ?? node.config.model ?? "gemini-1.5-flash"),
        systemPrompt: inputs["system_prompt"] as string | undefined,
        userMessage: String(inputs["user_message"] ?? ""),
        images: inputs["images"] as string[] | undefined,
      });
      if (!handle.ok) throw new Error(String(handle.error ?? "LLM task failed"));
      return handle.output;
    }

    case "CROP_IMAGE": {
      const { cropImageTask } = await import("./crop-image");
      const handle = await cropImageTask.triggerAndWait({
        image_url: String(inputs["image_url"] ?? ""),
        x_percent: Number(inputs["x_percent"] ?? 0),
        y_percent: Number(inputs["y_percent"] ?? 0),
        width_percent: Number(inputs["width_percent"] ?? 100),
        height_percent: Number(inputs["height_percent"] ?? 100),
      });
      if (!handle.ok) throw new Error(String(handle.error ?? "Crop task failed"));
      return handle.output;
    }

    case "EXTRACT_FRAME": {
      const { extractFrameTask } = await import("./extract-frame");
      const handle = await extractFrameTask.triggerAndWait({
        video_url: String(inputs["video_url"] ?? ""),
        timestamp: inputs["timestamp"] as number | string | undefined,
      });
      if (!handle.ok) throw new Error(String(handle.error ?? "Extract frame task failed"));
      return handle.output;
    }

    default:
      throw new Error(`Unknown node type: ${(node as BaseNode).type}`);
  }
}

// ---------------------------------------------------------------------------
// BFS wave builder
// Returns an ordered array of "waves" — nodes within a wave are independent
// and can execute concurrently. Nodes in wave N+1 only depend on wave 0..N.
// ---------------------------------------------------------------------------

function buildWaves(nodes: BaseNode[], edges: Edge[]): string[][] {
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>(); // source → targets that depend on it

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    dependents.set(node.id, []);
  }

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

// ---------------------------------------------------------------------------
// DB helpers — fire-and-forget per node to avoid blocking parallel execution
// ---------------------------------------------------------------------------

async function markNodeSuccess(
  workflowRunId: string,
  nodeId: string,
  output: ExecutionValue,
  inputs: Record<string, ExecutionValue>,
  startedAt: Date
) {
  await prisma.nodeRun.updateMany({
    where: { workflowRunId, nodeId },
    data: {
      status: "SUCCESS",
      outputs: { value: output } as Prisma.InputJsonValue,
      inputs: inputs as Prisma.InputJsonValue,
      completedAt: new Date(),
      durationMs: Date.now() - startedAt.getTime(),
    },
  });
}

async function markNodeFailed(
  workflowRunId: string,
  nodeId: string,
  error: string,
  startedAt: Date
) {
  await prisma.nodeRun.updateMany({
    where: { workflowRunId, nodeId },
    data: {
      status: "FAILED",
      error,
      completedAt: new Date(),
      durationMs: Date.now() - startedAt.getTime(),
    },
  });
}

// ---------------------------------------------------------------------------
// Orchestrator task
// ---------------------------------------------------------------------------

export const orchestratorTask = task({
  id: "workflow-orchestrator",

  run: async (payload: { workflowRunId: string; graph: WorkflowGraph }) => {
    const { workflowRunId, graph } = payload;

    // Shared mutable state — safe because waves execute sequentially;
    // only nodes *within* a wave run concurrently, and they only READ
    // outputs from prior waves (never the current wave).
    const outputs: Record<string, ExecutionValue> = {};
    const failedNodes = new Set<string>();

    const waves = buildWaves(graph.nodes, graph.edges);

    for (const wave of waves) {
      // Each wave: all nodes in the wave run concurrently via Promise.all.
      // A node whose direct upstream failed is skipped (marked FAILED) without
      // running, matching the upstream-propagation rule from the sequential engine.
      await Promise.all(
        wave.map(async (nodeId) => {
          const node = graph.nodes.find((n) => n.id === nodeId)!;
          const startedAt = new Date();

          // Check upstream failure — only direct parents matter
          const upstreamFailed = graph.edges
            .filter((e) => e.target === nodeId)
            .some((e) => failedNodes.has(e.source));

          if (upstreamFailed) {
            failedNodes.add(nodeId);
            await markNodeFailed(
              workflowRunId,
              nodeId,
              "Skipped: upstream node failed",
              startedAt
            );
            return;
          }

          try {
            const inputs = resolveInputs(node, graph.edges, outputs);
            const output = await executeNode(node, inputs);

            // Write output BEFORE the wave's Promise.all resolves so the
            // next wave can read it — this is safe because each nodeId is
            // unique within a wave and we never write the same key twice.
            outputs[nodeId] = output;

            await markNodeSuccess(workflowRunId, nodeId, output, inputs, startedAt);
          } catch (err) {
            failedNodes.add(nodeId);
            await markNodeFailed(
              workflowRunId,
              nodeId,
              err instanceof Error ? err.message : String(err),
              startedAt
            );
          }
        })
      );
    }

    // Determine final run status
    const totalNodes = graph.nodes.length;
    const failedCount = failedNodes.size;

    const finalStatus =
      failedCount === 0
        ? "SUCCESS"
        : failedCount === totalNodes
          ? "FAILED"
          : "PARTIAL";

    await prisma.workflowRun.update({
      where: { id: workflowRunId },
      data: { status: finalStatus, completedAt: new Date() },
    });

    return { outputs, hasFailed: failedCount > 0 };
  },
});