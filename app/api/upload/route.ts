/**
 * app/api/upload/route.ts
 *
 * POST /api/upload
 *
 * Accepts a multipart/form-data request containing a single file field named
 * "file". Streams the bytes to Transloadit and returns the CDN URL.
 *
 * Used by the frontend Upload Image Node and Upload Video Node.
 *
 * Request:  multipart/form-data  { file: File }
 * Response: { url: string; name: string; mime: string; size: number }
 *
 * Auth: Clerk (userId required)
 * Errors:
 *   400 — no file in body
 *   401 — unauthenticated
 *   415 — unsupported MIME type
 *   500 — Transloadit / server error
 */

import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { uploadFileBuffer } from "@/lib/transloadit";

// ---------------------------------------------------------------------------
// Allowed MIME types per node type
// ---------------------------------------------------------------------------

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/quicktime",   // .mov
  "video/webm",
  "video/x-m4v",       // .m4v
]);

const ALLOWED_TYPES = new Set([
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_VIDEO_TYPES,
]);

// ---------------------------------------------------------------------------
// POST handler
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  // 1. Auth
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Parse multipart body
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart/form-data body" },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: 'No file found. Send a multipart/form-data body with a "file" field.' },
      { status: 400 }
    );
  }

  // 3. Validate MIME type
  const mimeType = file.type;
  if (!ALLOWED_TYPES.has(mimeType)) {
    return NextResponse.json(
      {
        error: `Unsupported file type: ${mimeType}. Allowed: jpg, jpeg, png, webp, gif, mp4, mov, webm, m4v`,
      },
      { status: 415 }
    );
  }

  // 4. Convert File → Buffer
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // 5. Upload to Transloadit
  try {
    const result = await uploadFileBuffer(buffer, file.name, mimeType);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    console.error("[/api/upload] Transloadit error:", err);
    return NextResponse.json(
      {
        error: "Upload failed. Check server logs for details.",
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}