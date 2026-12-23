/**
 * Permanent file storage on Cloudinary.
 *
 * Environment variables (server only):
 *   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
 */
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

export interface UploadResult {
  url: string;
  name: string;
  mime: string;
  size: number;
}

export async function uploadFileBuffer(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<UploadResult> {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new Error(
      "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must be set"
    );
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "nextflow",
        resource_type: mimeType.startsWith("video/") ? "video" : "image",
      },
      (error, response) => {
        if (error || !response) {
          reject(new Error(`Storage upload failed: ${error?.message ?? "no response"}`));
        } else {
          resolve(response);
        }
      }
    );
    stream.end(buffer);
  });

  return { url: result.secure_url, name: filename, mime: mimeType, size: result.bytes };
}
