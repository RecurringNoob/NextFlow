import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { executeWorkflow } from "@/lib/execution/engine";
import { graphSchema } from "@/lib/validators/workflow";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { userId } = await auth();

  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const workflow = await prisma.workflow.findFirst({
    where: {
      id: params.id,
      userId,
    },
  });

  // ✅ FIX 1: null check FIRST
  if (!workflow) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // ✅ FIX 2: now safe
  if (!workflow.graph) {
    return Response.json(
      { error: "Workflow has no graph" },
      { status: 400 }
    );
  }

  const parsedGraph = graphSchema.parse(workflow.graph);

  const result = await executeWorkflow(parsedGraph);

  return Response.json({ result });
}