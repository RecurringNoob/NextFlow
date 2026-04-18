// app/api/workflows/[id]/run/route.ts

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { orchestratorTask } from "@/lib/execution/trigger-tasks/orchestrator";
import { graphSchema } from "@/lib/validators/workflow";
import { runWorkflowSchema } from "@/lib/validators/run";
import { sliceGraph, deriveScope } from "@/lib/execution/slice-graph";

import type { WorkflowGraph } from "@/lib/types/workflow";
import type { BaseNode } from "@/lib/types/node";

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

  // Create WorkflowRun immediately (history shows in-progress right away)
  const workflowRun = await prisma.workflowRun.create({
    data: {
      workflowId: workflow.id,
      userId,
      status: "RUNNING",
      scope,
      graphSnapshot: graph, // snapshot of the SLICED graph, not the full one
    },
  });

  // Create NodeRun rows for every node in the execution graph
  await prisma.nodeRun.createMany({
    data: graph.nodes.map((node: BaseNode) => ({
      workflowRunId: workflowRun.id,
      nodeId: node.id,
      nodeType: node.type,
      nodeLabel: node.label,
      status: "RUNNING",
    })),
  });

  // Trigger the orchestrator
  const triggerHandle = await orchestratorTask.trigger({
    workflowRunId: workflowRun.id,
    graph,
  });

  // Persist the Trigger.dev run handle for status polling
  await prisma.workflowRun.update({
    where: { id: workflowRun.id },
    data: { triggerRunId: triggerHandle.id },
  });

  return Response.json({ runId: workflowRun.id, scope });
}