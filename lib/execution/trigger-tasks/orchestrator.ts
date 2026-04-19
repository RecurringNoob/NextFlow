// lib/execution/trigger-tasks/orchestrator.ts

import { task } from "@trigger.dev/sdk";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

import type { WorkflowGraph } from "@/lib/types/workflow";
import type { BaseNode, Edge } from "@/lib/types/node";
import type { ExecutionValue } from "@/lib/types/execution";

// ---------------------------------------------------------------------------
// Config key normalisation
// The node UI stores config in camelCase (e.g. systemPrompt, userMessage,
// imageUrl, videoUrl) but handle IDs are snake_case (system_prompt,
// user_message, image_url, video_url, x_percent …).
// ---------------------------------------------------------------------------

const CAMEL_TO_HANDLE: Record<string, string> = {
  systemPrompt:  "system_prompt",
  userMessage:   "user_message",
  imageUrl:      "image_url",
  videoUrl:      "video_url",
  xPercent:      "x_percent",
  yPercent:      "y_percent",
  widthPercent:  "width_percent",
  heightPercent: "height_percent",
};

const HANDLE_TO_CAMEL: Record<string, string> = Object.fromEntries(
  Object.entries(CAMEL_TO_HANDLE).map(([c, h]) => [h, c])
);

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

  // 1. Wired values — edges always win over config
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

  // 2. Config fallback — normalise camelCase config keys to snake_case handle keys
  for (const [cfgKey, cfgVal] of Object.entries(node.config)) {
    const handleKey = CAMEL_TO_HANDLE[cfgKey] ?? cfgKey;
    if (!(handleKey in inputs)) inputs[handleKey] = cfgVal;
    // Also expose under original config key (e.g. "model", "text")
    if (!(cfgKey in inputs)) inputs[cfgKey] = cfgVal;
  }

  // 3. Expose wired snake_case values under their camelCase alias too
  for (const [handleKey, val] of Object.entries(inputs)) {
    const camelKey = HANDLE_TO_CAMEL[handleKey];
    if (camelKey && !(camelKey in inputs)) inputs[camelKey] = val;
  }

  return inputs;
}

// ---------------------------------------------------------------------------
// Single-node execution
//
// ⚠️  TRIGGER.DEV LIMITATION: triggerAndWait() cannot be called inside
//     Promise.all() — parallel child-task waits are not supported.
//     All sub-task calls MUST be sequentially awaited in the parent task.
//     We handle this by executing nodes within each wave one-by-one below.
// ---------------------------------------------------------------------------

async function executeNode(
  node: BaseNode,
  inputs: Record<string, ExecutionValue>
): Promise<ExecutionValue> {
  switch (node.type) {
    case "TEXT":
    case "INPUT":
      return (inputs["text"] as string) ?? node.config.text ?? "";

    case "UPLOAD_IMAGE":
      return (
        (inputs["image_url"] as string) ??
        (inputs["imageUrl"] as string) ??
        node.config.imageUrl ??
        null
      );

    case "UPLOAD_VIDEO":
      return (
        (inputs["video_url"] as string) ??
        (inputs["videoUrl"] as string) ??
        node.config.videoUrl ??
        null
      );

    case "OUTPUT":
      return inputs["input"] ?? null;

    case "LLM": {
      const { llmTask } = await import("./llm");
      const handle = await llmTask.triggerAndWait({
        model: String(inputs["model"] ?? node.config.model ?? "gemini-2.0-flash"),
        systemPrompt:
          (inputs["system_prompt"] as string | undefined) ??
          (inputs["systemPrompt"] as string | undefined),
        userMessage: String(
          inputs["user_message"] ?? inputs["userMessage"] ?? ""
        ),
        images: inputs["images"] as string[] | undefined,
      });
      if (!handle.ok) throw new Error(String(handle.error ?? "LLM task failed"));
      return handle.output;
    }

    case "CROP_IMAGE": {
      const { cropImageTask } = await import("./crop-image");
      const handle = await cropImageTask.triggerAndWait({
        image_url: String(inputs["image_url"] ?? inputs["imageUrl"] ?? ""),
        x_percent: Number(inputs["x_percent"] ?? inputs["xPercent"] ?? 0),
        y_percent: Number(inputs["y_percent"] ?? inputs["yPercent"] ?? 0),
        width_percent: Number(inputs["width_percent"] ?? inputs["widthPercent"] ?? 100),
        height_percent: Number(inputs["height_percent"] ?? inputs["heightPercent"] ?? 100),
      });
      if (!handle.ok) throw new Error(String(handle.error ?? "Crop task failed"));
      return handle.output;
    }

    case "EXTRACT_FRAME": {
      const { extractFrameTask } = await import("./extract-frame");
      const handle = await extractFrameTask.triggerAndWait({
        video_url: String(inputs["video_url"] ?? inputs["videoUrl"] ?? ""),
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
// BFS wave builder — unchanged, logic is correct
// ---------------------------------------------------------------------------

function buildWaves(nodes: BaseNode[], edges: Edge[]): string[][] {
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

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
// DB helpers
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

    const outputs: Record<string, ExecutionValue> = {};
    const failedNodes = new Set<string>();

    const waves = buildWaves(graph.nodes, graph.edges);

    for (const wave of waves) {
      // ⚠️  Execute nodes within each wave SEQUENTIALLY — not via Promise.all.
      //
      // Trigger.dev does not support calling triggerAndWait() in parallel
      // (i.e. inside Promise.all). Doing so throws:
      //   "Parallel waits are not supported"
      //
      // Nodes within the same wave are logically independent (no data
      // dependency between them), so sequential execution is always correct —
      // it's only slightly slower than true parallelism for nodes in the same
      // wave (e.g. CROP_IMAGE and EXTRACT_FRAME running in the same phase).
      for (const nodeId of wave) {
        const node = graph.nodes.find((n) => n.id === nodeId)!;
        const startedAt = new Date();

        // Check if any direct upstream parent failed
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
          continue;
        }

        try {
          const inputs = resolveInputs(node, graph.edges, outputs);
          const output = await executeNode(node, inputs);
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
      }
    }

    // Final run status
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