// lib/execution/trigger-tasks/orchestrator.ts

import { task, batch } from "@trigger.dev/sdk";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

import type { WorkflowGraph } from "@/lib/types/workflow";
import type { BaseNode, Edge } from "@/lib/types/node";
import type { ExecutionValue } from "@/lib/types/execution";
import { buildCacheKey } from "@/lib/execution/cache-key";
import { buildWaves } from "@/lib/execution/waves";
import { failRun } from "@/lib/execution/fail-run";

const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface NodeResult {
  output: ExecutionValue;
  tokensUsed: number | null;
  cached: boolean;
}

// A cache problem must never fail a node, so both helpers swallow errors
async function readCache(cacheKey: string): Promise<ExecutionValue | undefined> {
  try {
    const hit = await prisma.nodeOutputCache.findUnique({ where: { cacheKey } });
    if (!hit || hit.expiresAt < new Date()) return undefined;
    return (hit.output as { value: ExecutionValue }).value;
  } catch (err) {
    console.warn("Cache read failed:", err);
    return undefined;
  }
}

async function writeCache(cacheKey: string, nodeType: string, value: ExecutionValue) {
  try {
    const data = {
      nodeType,
      output: { value } as Prisma.InputJsonValue,
      expiresAt: new Date(Date.now() + CACHE_TTL_MS),
    };
    await prisma.nodeOutputCache.upsert({
      where: { cacheKey },
      create: { cacheKey, ...data },
      update: data,
    });
  } catch (err) {
    console.warn("Cache write failed:", err);
  }
}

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
// Node preparation
//
// Simple nodes resolve immediately. The others describe a child task, so that
// a whole wave can be started together with batch.triggerByTaskAndWait().
// (Calling triggerAndWait() inside Promise.all() is not supported.)
// ---------------------------------------------------------------------------

interface TaskResult {
  output: ExecutionValue;
  tokensUsed?: number | null;
  durationMs?: number;
}

type Prepared =
  | { kind: "value"; output: ExecutionValue }
  | {
      kind: "task";
      task: unknown;
      cacheParams: unknown;
      payload: unknown;
      read: (output: unknown) => TaskResult;
    };

async function prepareNode(
  node: BaseNode,
  inputs: Record<string, ExecutionValue>,
  workflowRunId: string
): Promise<Prepared> {
  const value = (output: ExecutionValue): Prepared => ({ kind: "value", output });
  const asOutput = (output: unknown): TaskResult => ({ output: output as ExecutionValue });

  switch (node.type) {
    case "TEXT":
    case "INPUT":
      return value((inputs["text"] as string) ?? node.config.text ?? "");

    case "UPLOAD_IMAGE":
      return value(
        (inputs["image_url"] as string) ??
        (inputs["imageUrl"] as string) ??
        node.config.imageUrl ??
        null
      );

    case "UPLOAD_VIDEO":
      return value(
        (inputs["video_url"] as string) ??
        (inputs["videoUrl"] as string) ??
        node.config.videoUrl ??
        null
      );

    case "OUTPUT":
      return value(inputs["input"] ?? null);

    case "LLM": {
      const { llmTask, resolveModel } = await import("./llm");
      const params = {
        model: resolveModel(String(inputs["model"] ?? node.config.model ?? "")),
        systemPrompt:
          (inputs["system_prompt"] as string | undefined) ??
          (inputs["systemPrompt"] as string | undefined),
        userMessage: String(
          inputs["user_message"] ?? inputs["userMessage"] ?? ""
        ),
        images: inputs["images"] as string[] | undefined,
      };
      return {
        kind: "task",
        task: llmTask,
        cacheParams: params,
        payload: { ...params, progress: { workflowRunId, nodeId: node.id } },
        read: (output) => {
          const o = output as { text: string; tokensUsed: number | null; durationMs: number };
          return { output: o.text, tokensUsed: o.tokensUsed, durationMs: o.durationMs };
        },
      };
    }

    case "CROP_IMAGE": {
      const { cropImageTask } = await import("./crop-image");
      const params = {
        image_url: String(inputs["image_url"] ?? inputs["imageUrl"] ?? ""),
        x_percent: Number(inputs["x_percent"] ?? inputs["xPercent"] ?? 0),
        y_percent: Number(inputs["y_percent"] ?? inputs["yPercent"] ?? 0),
        width_percent: Number(inputs["width_percent"] ?? inputs["widthPercent"] ?? 100),
        height_percent: Number(inputs["height_percent"] ?? inputs["heightPercent"] ?? 100),
      };
      return { kind: "task", task: cropImageTask, cacheParams: params, payload: params, read: asOutput };
    }

    case "EXTRACT_FRAME": {
      const { extractFrameTask } = await import("./extract-frame");
      const params = {
        video_url: String(inputs["video_url"] ?? inputs["videoUrl"] ?? ""),
        timestamp: inputs["timestamp"] as number | string | undefined,
      };
      return { kind: "task", task: extractFrameTask, cacheParams: params, payload: params, read: asOutput };
    }

    default:
      throw new Error(`Unknown node type: ${(node as BaseNode).type}`);
  }
}

// ---------------------------------------------------------------------------
// DB helpers
// ---------------------------------------------------------------------------

async function markNodeSuccess(
  workflowRunId: string,
  nodeId: string,
  { output, tokensUsed, cached }: NodeResult,
  inputs: Record<string, ExecutionValue>,
  startedAt: Date,
  durationMs = Date.now() - startedAt.getTime()
) {
  await prisma.nodeRun.updateMany({
    where: { workflowRunId, nodeId },
    data: {
      status: "SUCCESS",
      tokensUsed,
      cachedOutput: cached,
      outputs: { value: output } as Prisma.InputJsonValue,
      inputs: inputs as Prisma.InputJsonValue,
      completedAt: new Date(),
      durationMs,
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

  onFailure: async ({ payload }: { payload: { workflowRunId: string } }) => {
    await failRun(payload.workflowRunId, "The workflow worker failed");
  },

  run: async (payload: { workflowRunId: string; graph: WorkflowGraph }) => {
    const { workflowRunId, graph } = payload;

    const outputs: Record<string, ExecutionValue> = {};
    const failedNodes = new Set<string>();

    const { userId } = await prisma.workflowRun.findUniqueOrThrow({
      where: { id: workflowRunId },
      select: { userId: true },
    });

    const waves = buildWaves(graph.nodes, graph.edges);

    const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

    for (const wave of waves) {
      const queued: {
        nodeId: string;
        inputs: Record<string, ExecutionValue>;
        startedAt: Date;
        cacheKey: string;
        prepared: Extract<Prepared, { kind: "task" }>;
      }[] = [];

      const fail = async (nodeId: string, error: string, startedAt: Date) => {
        failedNodes.add(nodeId);
        await markNodeFailed(workflowRunId, nodeId, error, startedAt);
      };

      const succeed = async (
        nodeId: string,
        result: NodeResult,
        inputs: Record<string, ExecutionValue>,
        startedAt: Date,
        durationMs?: number
      ) => {
        outputs[nodeId] = result.output;
        await markNodeSuccess(workflowRunId, nodeId, result, inputs, startedAt, durationMs);
      };

      // 1. Finish simple and cached nodes, and queue the rest
      for (const nodeId of wave) {
        const node = graph.nodes.find((n) => n.id === nodeId)!;
        const startedAt = new Date();

        const upstreamFailed = graph.edges
          .filter((e) => e.target === nodeId)
          .some((e) => failedNodes.has(e.source));
        if (upstreamFailed) {
          await fail(nodeId, "Skipped: upstream node failed", startedAt);
          continue;
        }

        try {
          await prisma.nodeRun.updateMany({
            where: { workflowRunId, nodeId },
            data: { status: "RUNNING", startedAt },
          });
          const inputs = resolveInputs(node, graph.edges, outputs);
          const prepared = await prepareNode(node, inputs, workflowRunId);

          if (prepared.kind === "value") {
            await succeed(nodeId, { output: prepared.output, tokensUsed: null, cached: false }, inputs, startedAt);
            continue;
          }

          const cacheKey = buildCacheKey(userId, node.type, prepared.cacheParams);
          const hit = node.config.cache !== false ? await readCache(cacheKey) : undefined;
          if (hit !== undefined) {
            await succeed(nodeId, { output: hit, tokensUsed: 0, cached: true }, inputs, startedAt);
            continue;
          }

          queued.push({ nodeId, inputs, startedAt, cacheKey, prepared });
        } catch (err) {
          await fail(nodeId, message(err), startedAt);
        }
      }

      if (queued.length === 0) continue;

      // 2. Run the queued nodes in parallel. Results come back in input order.
      let runs: { ok: boolean; output?: unknown; error?: unknown }[];
      try {
        const result = await batch.triggerByTaskAndWait(
          queued.map((q) => ({ task: q.prepared.task, payload: q.prepared.payload })) as never
        );
        runs = (result as unknown as { runs: typeof runs }).runs;
      } catch (err) {
        for (const q of queued) await fail(q.nodeId, message(err), q.startedAt);
        continue;
      }

      // 3. Record each result
      for (const [i, q] of queued.entries()) {
        const run = runs[i];
        if (!run?.ok) {
          const error = run?.error as { message?: string } | undefined;
          await fail(q.nodeId, error?.message ?? String(run?.error ?? "Task failed"), q.startedAt);
          continue;
        }
        const { output, tokensUsed = null, durationMs } = q.prepared.read(run.output);
        const type = graph.nodes.find((n) => n.id === q.nodeId)!.type;
        await writeCache(q.cacheKey, type, output);
        await succeed(q.nodeId, { output, tokensUsed, cached: false }, q.inputs, q.startedAt, durationMs);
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