import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { createWorkflowSchema } from "@/lib/validators/workflow";

export async function POST(req: Request) {
  const { userId } = await auth();

  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createWorkflowSchema.parse(body);

    // ✅ ensure user exists (important fix)
    await prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: {
        id: userId,
        email: "unknown@example.com",
      },
    });

    const workflow = await prisma.workflow.create({
      data: {
        userId,
        name: parsed.name,
        description: parsed.description,
        graph: parsed.graph,
      },
    });

    return Response.json(workflow);
  } catch (err) {
    console.error("Create workflow error:", err);
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function GET() {
  const { userId } = await auth();

  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const workflows = await prisma.workflow.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });

  return Response.json(workflows);
}