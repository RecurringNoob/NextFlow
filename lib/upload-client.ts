import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "@/lib/upload-limits";

export async function uploadMedia(file: File, kind: "image" | "video") {
  const maxBytes = kind === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
  if (file.size > maxBytes) {
    throw new Error(`File is too large. Maximum is ${maxBytes / 1024 / 1024} MB.`);
  }

  const signRes = await fetch("/api/upload/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind }),
  });
  const signed = await signRes.json().catch(() => ({}));
  if (!signRes.ok) throw new Error(signed.error ?? `Upload failed (${signRes.status})`);

  const form = new FormData();
  for (const [key, value] of Object.entries(signed.fields)) form.append(key, String(value));
  form.append("file", file);

  const res = await fetch(signed.uploadUrl, { method: "POST", body: form });
  const result = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(result.error?.message ?? `Upload failed (${res.status})`);

  return { url: result.secure_url as string, name: file.name };
}
