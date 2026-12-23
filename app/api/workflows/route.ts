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

    // Ensure user exists (handles missed Clerk webhooks)
    await prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: {
        id: userId,
        email: `${userId}@unknown.invalid`,
      },
    });

    // Auto-increment name if taken: "Untitled" → "Untitled 1" → "Untitled 2"
    let workflow;
    let attempt = 0;

    while (true) {
      const name =
        attempt === 0 ? parsed.name : `${parsed.name} ${attempt}`;
      try {
        workflow = await prisma.workflow.create({
          data: {
            userId,
            name,
            description: parsed.description,
            graph: parsed.graph,
          },
        });
        break;
      } catch (e: any) {
        if (e.code === "P2002" && attempt < 99) {
          attempt++;
        } else {
          throw e;
        }
      }
    }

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