import { prisma } from "@/lib/prisma";

// Longer than any normal run, including time spent queued
export const STALE_RUN_MS = 60 * 60 * 1000;

/** Close a run that can no longer finish, along with its unfinished nodes. */
export async function failRun(workflowRunId: string, error: string) {
  const completedAt = new Date();
  await prisma.nodeRun.updateMany({
    where: { workflowRunId, status: { in: ["PENDING", "RUNNING"] } },
    data: { status: "FAILED", error, completedAt },
  });
  await prisma.workflowRun.updateMany({
    where: { id: workflowRunId, status: "RUNNING" },
    data: { status: "FAILED", completedAt },
  });
}

/** Catches crashes where the worker never got to report the failure. */
export async function failStaleRuns(userId: string) {
  const stale = await prisma.workflowRun.findMany({
    where: {
      userId,
      status: "RUNNING",
      startedAt: { lt: new Date(Date.now() - STALE_RUN_MS) },
    },
    select: { id: true },
  });
  for (const run of stale) await failRun(run.id, "Run timed out");
}
