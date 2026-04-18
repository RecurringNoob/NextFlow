/**
 * app/api/workflows/[id]/export/route.ts
 *
 * GET /api/workflows/[id]/export
 *
 * Returns the workflow as a downloadable JSON file.
 *
 * Response headers:
 *   Content-Type:        application/json
 *   Content-Disposition: attachment; filename="<workflow-name>.json"
 *
 * Export shape:
 *   {
 *     version: 1,
 *     name: string,
 *     description: string | null,
 *     graph: WorkflowGraph,
 *     exportedAt: string  // ISO timestamp
 *   }
 *
 * Auth:   Clerk (userId required)
 * Errors: 401 unauthenticated, 404 not found / not owned
 */

import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Auth
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // 2. Ownership check
  const workflow = await prisma.workflow.findFirst({
    where: { id, userId },
  });
  if (!workflow) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }

  // 3. Build export payload
  const exportPayload = {
    version: 1,
    name: workflow.name,
    description: workflow.description ?? null,
    graph: workflow.graph,
    exportedAt: new Date().toISOString(),
  };

  // 4. Sanitize filename — strip characters that are unsafe in Content-Disposition
  const safeName = workflow.name
    .replace(/[^a-z0-9\-_ ]/gi, "")
    .trim()
    .replace(/\s+/g, "-") || "workflow";

  const filename = `${safeName}.json`;

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}