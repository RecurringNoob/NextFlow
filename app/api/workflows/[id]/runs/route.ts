import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { failStaleRuns } from "@/lib/execution/fail-run";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  // Ownership check
  const workflow = await prisma.workflow.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!workflow)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  await failStaleRuns(userId);

  const runs = await prisma.workflowRun.findMany({
    where: { workflowId: id },
    orderBy: { startedAt: "desc" },
    take: 50,
    include: {
      nodeRuns: { orderBy: { startedAt: "asc" } },
    },
  });

  return NextResponse.json(runs);
}