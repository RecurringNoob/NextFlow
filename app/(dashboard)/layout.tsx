import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { seedSampleWorkflow } from "@/lib/seed-sample-workflow";
import { prisma } from "@/lib/prisma";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.userId) {
    redirect("/sign-in");
  }

  const userId = session.userId;

  const workflowCount = await prisma.workflow.count({
    where: { userId },
  });

  if (workflowCount === 0) {
    try {
      await seedSampleWorkflow(userId);
    } catch (err) {
      console.error("Seeding failed:", err);
    }
  }

  return <>{children}</>;
}