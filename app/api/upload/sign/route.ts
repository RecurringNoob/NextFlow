// Returns signed parameters so the browser can upload straight to Cloudinary,
// without the file passing through this server.
import { auth } from "@clerk/nextjs/server";
import { v2 as cloudinary } from "cloudinary";
import { prisma } from "@/lib/prisma";

const MAX_UPLOADS_PER_MINUTE = 10;
const MAX_UPLOADS_PER_DAY = 100;

const FORMATS = {
  image: "jpg,jpeg,png,webp,gif",
  video: "mp4,mov,webm,m4v",
};

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const kind = body?.kind;
  if (kind !== "image" && kind !== "video") {
    return Response.json({ error: "kind must be image or video" }, { status: 400 });
  }

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return Response.json({ error: "Uploads are not configured" }, { status: 500 });
  }

  const allowed = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"upload:" + userId}))`;
    const since = (ms: number) => ({
      where: { userId, createdAt: { gte: new Date(Date.now() - ms) } },
    });
    if (
      (await tx.uploadEvent.count(since(60_000))) >= MAX_UPLOADS_PER_MINUTE ||
      (await tx.uploadEvent.count(since(86_400_000))) >= MAX_UPLOADS_PER_DAY
    ) {
      return false;
    }
    await tx.uploadEvent.create({ data: { userId } });
    return true;
  }, { maxWait: 10_000, timeout: 15_000 });
  if (!allowed) {
    return Response.json({ error: "Upload limit reached. Try again later." }, { status: 429 });
  }

  const params = {
    allowed_formats: FORMATS[kind as "image" | "video"],
    folder: "nextflow",
    timestamp: Math.round(Date.now() / 1000),
  };

  return Response.json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${kind}/upload`,
    fields: {
      ...params,
      api_key: CLOUDINARY_API_KEY,
      signature: cloudinary.utils.api_sign_request(params, CLOUDINARY_API_SECRET),
    },
  });
}
