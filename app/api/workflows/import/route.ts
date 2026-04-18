/**
 * app/api/workflows/import/route.ts
 *
 * POST /api/workflows/import
 *
 * Accepts the JSON shape produced by GET /api/workflows/[id]/export and
 * creates a new workflow for the authenticated user.
 *
 * Request body (JSON):
 *   {
 *     version: 1,
 *     name: string,
 *     description?: string | null,
 *     graph: WorkflowGraph,
 *     exportedAt?: string   // ignored — present in export files but not used
 *   }
 *
 * Name collision strategy:
 *   If a workflow with the same name already exists for this user, the import
 *   appends " (imported)" and then, if that also exists, appends a timestamp
 *   suffix — e.g. "My Workflow (imported 2026-01-14T10:30:00.000Z)".
 *   This avoids breaking the @@unique([userId, name]) constraint without
 *   silently overwriting existing work.
 *
 * Response: the newly created Workflow record (same shape as POST /api/workflows)
 *
 * Auth:   Clerk (userId required)
 * Errors: 401 unauthenticated, 422 validation failure, 500 server error
 */

import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { graphSchema } from "@/lib/validators/workflow";

// ---------------------------------------------------------------------------
// Request schema
// ---------------------------------------------------------------------------

const importWorkflowSchema = z.object({
  version: z.literal(1),
  name: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
  graph: graphSchema,
  // exportedAt is optional and ignored — present in export files
  exportedAt: z.string().optional(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Resolve a unique workflow name for this user.
 * If `desiredName` is already taken, try "<name> (imported)", then
 * "<name> (imported <ISO timestamp>)".
 */
async function resolveUniqueName(
  userId: string,
  desiredName: string
): Promise<string> {
  const existing = await prisma.workflow.findFirst({
    where: { userId, name: desiredName },
    select: { id: true },
  });

  if (!existing) return desiredName;

  const importedName = `${desiredName} (imported)`;
  const existingImported = await prisma.workflow.findFirst({
    where: { userId, name: importedName },
    select: { id: true },
  });

  if (!existingImported) return importedName;

  // Final fallback — timestamp suffix guarantees uniqueness
  return `${desiredName} (imported ${new Date().toISOString()})`;
}

// ---------------------------------------------------------------------------
// POST handler
// ---------------------------------------------------------------------------

export async function POST(req: NextRequest) {
  // 1. Auth
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Parse + validate body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 422 }
    );
  }

  const parsed = importWorkflowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid import file", details: parsed.error.flatten() },
      { status: 422 }
    );
  }

  const { name, description, graph } = parsed.data;

  // 3. Ensure user row exists (handles missed webhooks — same pattern as POST /api/workflows)
  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, email: `${userId}@unknown.invalid` },
  });

  // 4. Resolve a unique name — never overwrite existing workflows silently
  const resolvedName = await resolveUniqueName(userId, name);

  // 5. Create the workflow
  try {
    const workflow = await prisma.workflow.create({
      data: {
        userId,
        name: resolvedName,
        description: description ?? null,
        graph: graph as object,
      },
    });

    return NextResponse.json(workflow, { status: 201 });
  } catch (err) {
    console.error("[/api/workflows/import] Create error:", err);
    return NextResponse.json(
      { error: "Failed to import workflow" },
      { status: 500 }
    );
  }
}