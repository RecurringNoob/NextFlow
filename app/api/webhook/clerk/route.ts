import { Webhook } from "svix";
import { headers } from "next/headers";
import { WebhookEvent } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const payload = await req.text();
  const headerPayload = await headers();

  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  if (!svix_id || !svix_timestamp || !svix_signature) {
    return Response.json({ error: "Missing svix headers" }, { status: 400 });
  }

  // 🔐 Verify webhook FIRST
  let event: WebhookEvent;

  try {
    const wh = new Webhook(process.env.CLERK_WEBHOOK_SECRET!);

    event = wh.verify(payload, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    }) as WebhookEvent;

    console.log("✅ VERIFIED:", event.type);
  } catch (err) {
    console.error("❌ VERIFY FAILED:", err);
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  // 🧠 Idempotency check (AFTER verification)
  const existing = await prisma.webhookEvent.findUnique({
    where: { eventId: svix_id },
  });

  if (existing) {
    return Response.json({ success: true });
  }

  try {
    switch (event.type) {
      case "user.created":
      case "user.updated": {
        const primaryEmailId = event.data.primary_email_address_id;

        const email =
          event.data.email_addresses?.find(
            (e) => e.id === primaryEmailId
          )?.email_address ||
          event.data.email_addresses?.[0]?.email_address ||
          `${event.data.id}@unknown.invalid`;

        await prisma.user.upsert({
          where: { id: event.data.id },
          update: { email },
          create: { id: event.data.id, email },
        });

        break;
      }

      case "user.deleted":
        if (event.data.id) {
          await prisma.user
            .delete({
              where: { id: event.data.id },
            })
            .catch(() => { });
        }
        break;
    }

    // ✅ Store processed event (idempotency)
    await prisma.webhookEvent.create({
      data: { eventId: svix_id },
    });

    return Response.json({ success: true });
  } catch (err) {
    console.error("❌ WEBHOOK HANDLER ERROR:", err);
    return Response.json({ error: "Internal error" }, { status: 500 });
  }
}