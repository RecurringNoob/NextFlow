/**
 * Fetch a media file, but only from our own Cloudinary account. Node config is
 * user-controlled, so the worker must not fetch arbitrary URLs.
 */
export function assertStorageUrl(url: string): URL {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloud) throw new Error("CLOUDINARY_CLOUD_NAME is not set");

  const parsed = new URL(url);
  const allowed = [`/${cloud}/image/upload/`, `/${cloud}/video/upload/`];
  if (
    parsed.protocol !== "https:" ||
    parsed.host !== "res.cloudinary.com" ||
    !allowed.some((prefix) => parsed.pathname.startsWith(prefix))
  ) {
    throw new Error("Only files uploaded to this app can be used. Upload the file again.");
  }
  return parsed;
}

export async function fetchStoredFile(url: string): Promise<Response> {
  const res = await fetch(assertStorageUrl(url), { redirect: "error" });
  if (!res.ok) throw new Error(`Failed to fetch file (HTTP ${res.status})`);
  return res;
}
