import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { updateWorkflowSchema } from "@/lib/validators/workflow";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params; // 👈 Unwrap params here
  const { userId } = await auth();

  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const workflow = await prisma.workflow.findFirst({
    where: {
      id: id,
      userId,
    },
  });

  if (!workflow) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  return Response.json(workflow);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params; // 👈 Unwrap params here
  const { userId } = await auth();

  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = updateWorkflowSchema.parse(body);

    // 🔒 ensure ownership
    const existing = await prisma.workflow.findFirst({
      where: {
        id: id,
        userId,
      },
    });

    if (!existing) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    const updated = await prisma.workflow.update({
      where: { id: id },
      data: {
        ...parsed,
      },
    });

    return Response.json(updated);
  } catch (err) {
    console.error("Update workflow error:", err);
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params; // 👈 Unwrap params here
  const { userId } = await auth();

  if (!userId) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 🔒 ensure ownership
    const existing = await prisma.workflow.findFirst({
      where: {
        id: id,
        userId,
      },
    });

    if (!existing) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }

    await prisma.workflow.delete({
      where: { id: id },
    });

    return Response.json({ success: true });
  } catch (err) {
    console.error("Delete workflow error:", err);
    return Response.json({ error: "Internal error" }, { status: 500 });
  }
}