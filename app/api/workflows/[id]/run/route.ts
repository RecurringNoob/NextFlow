// app/api/workflows/[id]/run/route.ts

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { orchestratorTask } from "@/lib/execution/trigger-tasks/orchestrator";
import { graphSchema } from "@/lib/validators/workflow";
import { runWorkflowSchema } from "@/lib/validators/run";
import { sliceGraph, deriveScope } from "@/lib/execution/slice-graph";
import { failRun } from "@/lib/execution/fail-run";

import type { WorkflowGraph } from "@/lib/types/workflow";
import type { BaseNode } from "@/lib/types/node";

const MAX_RUNS_PER_MINUTE = 5;
const MAX_RUNS_PER_DAY = 100;
const MAX_NODES_PER_RUN = 30;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // Parse + validate request body (nodeIds is optional)
  const body = await req.json().catch(() => ({}));
  const parsed = runWorkflowSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 422 });
  }
  const { nodeIds } = parsed.data;

  // Ownership check
  const workflow = await prisma.workflow.findFirst({
    where: { id, userId },
  });
  if (!workflow) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // Validate graph
  const graphParsed = graphSchema.safeParse(workflow.graph);
  if (!graphParsed.success) {
    return Response.json({ error: graphParsed.error.flatten() }, { status: 422 });
  }
  const fullGraph = graphParsed.data as WorkflowGraph;

  // Validate that requested nodeIds actually exist in the workflow
  if (nodeIds) {
    const knownIds = new Set(fullGraph.nodes.map((n) => n.id));
    const unknown = nodeIds.filter((id) => !knownIds.has(id));
    if (unknown.length > 0) {
      return Response.json(
        { error: `Unknown node IDs: ${unknown.join(", ")}` },
        { status: 422 }
      );
    }
  }

  // Derive scope and slice graph
  const scope = deriveScope(fullGraph, nodeIds);
  const graph = nodeIds ? sliceGraph(fullGraph, nodeIds) : fullGraph;

  if (graph.nodes.length > MAX_NODES_PER_RUN) {
    return Response.json(
      { error: `A run is limited to ${MAX_NODES_PER_RUN} nodes` },
      { status: 422 }
    );
  }

  // Check the limits and create the run under a per-user lock, so parallel
  // requests cannot all pass the check at once.
  const workflowRun = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;

    const since = (ms: number) => ({
      where: { userId, startedAt: { gte: new Date(Date.now() - ms) } },
    });
    const lastMinute = await tx.workflowRun.count(since(60_000));
    const lastDay = await tx.workflowRun.count(since(86_400_000));
    if (lastMinute >= MAX_RUNS_PER_MINUTE || lastDay >= MAX_RUNS_PER_DAY) {
      return null;
    }

    return tx.workflowRun.create({
      data: {
        workflowId: workflow.id,
        userId,
        status: "RUNNING",
        scope,
        graphSnapshot: graph, // snapshot of the SLICED graph, not the full one
      },
    });
  });

  if (!workflowRun) {
    return Response.json(
      { error: "Run limit reached. Try again later." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  let triggerRunId: string;
  try {
    // Create NodeRun rows for every node in the execution graph
    await prisma.nodeRun.createMany({
      data: graph.nodes.map((node: BaseNode) => ({
        workflowRunId: workflowRun.id,
        nodeId: node.id,
        nodeType: node.type,
        nodeLabel: node.label,
        status: "PENDING",
      })),
    });

    // Trigger the orchestrator
    const handle = await orchestratorTask.trigger({
      workflowRunId: workflowRun.id,
      graph,
    });
    triggerRunId = handle.id;
  } catch (err) {
    console.error("Could not start run:", err);
    await failRun(workflowRun.id, "Could not start the run").catch((e: unknown) =>
      console.error("Could not mark the run as failed:", e)
    );
    return Response.json({ error: "Could not start the run. Try again." }, { status: 502 });
  }

  // The worker is already running, so a failure here must not fail the run
  await prisma.workflowRun
    .update({ where: { id: workflowRun.id }, data: { triggerRunId } })
    .catch((e: unknown) => console.warn("Could not save the Trigger.dev run ID:", e));

  return Response.json({ runId: workflowRun.id, scope });
}