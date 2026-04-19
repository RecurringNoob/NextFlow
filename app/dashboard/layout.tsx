import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { seedSampleWorkflow } from "@/lib/seed-sample-workflow";
import { prisma } from "@/lib/prisma";
import { currentUser } from "@clerk/nextjs/server";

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

  // Ensure the User row exists — Clerk webhook may have been missed
  let email = `${userId}@unknown.com`;
  try {
    const clerkUser = await currentUser();
    email = clerkUser?.emailAddresses?.[0]?.emailAddress ?? email;
  } catch {
    // Clerk API unreachable — fall back to placeholder email
  }

  await prisma.user.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, email },
  });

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