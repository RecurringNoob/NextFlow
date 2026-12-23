/**
 * Runs a saved workflow with the cache off (cold), then on (warm).
 *
 *   npx tsx scripts/benchmark.ts <workflowId> [runs=5]
 *
 * Needs DATABASE_URL and TRIGGER_SECRET_KEY in .env, and a running Trigger.dev
 * worker. Every cold run calls the real model and media services, so it costs
 * money. The runs appear in the workflow's run history.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { tasks } from "@trigger.dev/sdk";
import { graphSchema } from "../lib/validators/workflow";
import type { orchestratorTask } from "../lib/execution/trigger-tasks/orchestrator";
import type { WorkflowGraph } from "../lib/types/workflow";
import { summarize, type RunSample } from "./benchmark-stats";

const TIMEOUT_MS = 10 * 60 * 1000;
const prisma = new PrismaClient();

async function runOnce(workflowId: string, userId: string, graph: WorkflowGraph): Promise<RunSample> {
  const run = await prisma.workflowRun.create({
    data: {
      workflowId,
      userId,
      status: "RUNNING",
      scope: "FULL",
      graphSnapshot: graph as object,
      nodeRuns: {
        create: graph.nodes.map((n) => ({
          nodeId: n.id,
          nodeType: n.type,
          nodeLabel: n.label,
          status: "PENDING" as const,
        })),
      },
    },
  });

  await tasks.trigger<typeof orchestratorTask>("workflow-orchestrator", {
    workflowRunId: run.id,
    graph,
  });

  const deadline = Date.now() + TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
    const current = await prisma.workflowRun.findUniqueOrThrow({
      where: { id: run.id },
      include: { nodeRuns: true },
    });
    if (current.status === "RUNNING") continue;
    if (current.status !== "SUCCESS" || !current.completedAt) {
      const errors = current.nodeRuns.map((n) => n.error).filter(Boolean).join("; ");
      throw new Error(`Run ${run.id} ended as ${current.status}: ${errors}`);
    }
    return {
      totalMs: current.completedAt.getTime() - current.startedAt.getTime(),
      nodeSumMs: current.nodeRuns.reduce((sum, n) => sum + (n.durationMs ?? 0), 0),
      tokens: current.nodeRuns.reduce((sum, n) => sum + (n.tokensUsed ?? 0), 0),
      cachedNodes: current.nodeRuns.filter((n) => n.cachedOutput).length,
    };
  }
  throw new Error(`Run ${run.id} timed out. Is the Trigger.dev worker running?`);
}

async function main() {
  const [workflowId, runsArg = "5"] = process.argv.slice(2);
  const runs = Number(runsArg);
  if (!workflowId || !Number.isInteger(runs) || runs < 1 || runs > 20) {
    throw new Error("Usage: npx tsx scripts/benchmark.ts <workflowId> [runs 1-20]");
  }

  const workflow = await prisma.workflow.findUniqueOrThrow({ where: { id: workflowId } });
  const graph = graphSchema.parse(workflow.graph) as WorkflowGraph;
  if (graph.nodes.length === 0) throw new Error("This workflow has no nodes");

  const withCache = (cache: boolean): WorkflowGraph => ({
    edges: graph.edges,
    nodes: graph.nodes.map((n) => ({ ...n, config: { ...n.config, cache } })),
  });

  const measure = async (label: string, cache: boolean) => {
    const samples: RunSample[] = [];
    for (let i = 1; i <= runs; i++) {
      const s = await runOnce(workflow.id, workflow.userId, withCache(cache));
      console.log(`${label} ${i}/${runs}: ${(s.totalMs / 1000).toFixed(1)}s, ${s.tokens} tokens`);
      samples.push(s);
    }
    return samples;
  };

  // Cold runs also fill the cache that the warm runs read
  const cold = await measure("cold", false);
  const warm = await measure("warm", true);
  const r = summarize(cold, warm);
  const sec = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

  console.log(`
"${workflow.name}": ${graph.nodes.length} nodes, median of ${runs} runs
  Cold run                  ${sec(r.coldMs)}
  Cached run                ${sec(r.warmMs)}
  Time saved by caching     ${r.cacheSpeedupPercent.toFixed(0)}%
  Nodes served from cache   ${r.cachedNodes}
  Tokens saved per run      ${r.tokensSaved} of ${r.coldTokens}
  Sum of cold node times    ${sec(r.coldNodeSumMs)} (rough guide only, not a sequential benchmark)`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
