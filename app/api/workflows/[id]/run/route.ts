import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { graphSchema } from "@/lib/validators/workflow";
import { executeWorkflow } from "@/lib/execution/engine";
import { Prisma } from "@prisma/client";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const { userId } = await auth();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const workflow = await prisma.workflow.findFirst({
    where: { id: params.id, userId },
  });
  if (!workflow)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  const graphParse = graphSchema.safeParse(workflow.graph);
  if (!graphParse.success)
    return NextResponse.json(
      { error: "Invalid graph", issues: graphParse.error.issues },
      { status: 422 }
    );

  // Create the run record immediately so history shows "RUNNING"
  const workflowRun = await prisma.workflowRun.create({
    data: {
      workflowId: params.id,
      userId,
      scope: "FULL",
      status: "RUNNING",
      graphSnapshot: workflow.graph as object,
    },
  });

  const wallStart = Date.now();

  try {
    const { result, nodeRuns, hasFailed } = await executeWorkflow(
      graphParse.data
    );

    // Persist a NodeRun row for every node that was attempted
    await prisma.nodeRun.createMany({
      data: graphParse.data.nodes
        .filter((node) => nodeRuns[node.id])
        .map((node) => {
          const nr = nodeRuns[node.id];
          return {
            workflowRunId: workflowRun.id,
            nodeId: node.id,
            nodeType: node.type,
            nodeLabel: node.label,
            status: nr.status,
            inputs: nr.inputs as object,
            outputs: nr.output !== null
              ? { value: nr.output } as Prisma.InputJsonValue : Prisma.JsonNull,
            error: nr.error ?? null,
            startedAt: nr.startedAt,
            completedAt: nr.completedAt,
            durationMs: nr.durationMs,
          };
        }),
    });

    const durationMs = Date.now() - wallStart;

    await prisma.workflowRun.update({
      where: { id: workflowRun.id },
      data: {
        status: hasFailed ? "PARTIAL" : "SUCCESS",
        completedAt: new Date(),
        durationMs,
      },
    });

    return NextResponse.json({ result, runId: workflowRun.id });
  } catch (err) {
    await prisma.workflowRun.update({
      where: { id: workflowRun.id },
      data: {
        status: "FAILED",
        completedAt: new Date(),
        durationMs: Date.now() - wallStart,
      },
    });
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Execution failed" },
      { status: 500 }
    );
  }
}