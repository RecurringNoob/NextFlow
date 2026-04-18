/**
 * lib/transloadit.ts
 *
 * Singleton Transloadit client + two server-side upload helpers:
 *
 *   uploadFileBuffer(buffer, filename, mimeType)
 *     → Uploads a raw Buffer directly to Transloadit.
 *       Used by POST /api/upload for image and video nodes.
 *       Returns the ssl_url of the uploaded original.
 *
 *   uploadFromUrl(sourceUrl, filename)
 *     → Fetches bytes from a URL and re-uploads them to Transloadit.
 *       Used inside Trigger.dev tasks to persist FFmpeg output to the CDN.
 *       Returns the ssl_url of the uploaded file.
 *
 * Environment variables required:
 *   TRANSLOADIT_KEY    — Auth Key from the Transloadit dashboard
 *   TRANSLOADIT_SECRET — Auth Secret from the Transloadit dashboard
 */

import { Transloadit } from "@transloadit/node";

// ---------------------------------------------------------------------------
// Singleton client
// ---------------------------------------------------------------------------

function getClient(): Transloadit {
  const authKey = process.env.TRANSLOADIT_KEY;
  const authSecret = process.env.TRANSLOADIT_SECRET;

  if (!authKey || !authSecret) {
    throw new Error(
      "Missing Transloadit credentials. Set TRANSLOADIT_KEY and TRANSLOADIT_SECRET."
    );
  }

  return new Transloadit({ authKey, authSecret });
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TransloaditUploadResult {
  /** HTTPS CDN URL of the uploaded file */
  url: string;
  /** File name as stored by Transloadit */
  name: string;
  /** MIME type reported by Transloadit */
  mime: string;
  /** File size in bytes */
  size: number;
}

// ---------------------------------------------------------------------------
// uploadFileBuffer
// ---------------------------------------------------------------------------

/**
 * Upload a raw Buffer to Transloadit and return CDN details.
 *
 * Uses inline Assembly steps (no pre-configured template needed):
 *   :original → /upload/handle  stores the file as-is and marks it as a result.
 */
export async function uploadFileBuffer(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<TransloaditUploadResult> {
  const client = getClient();

  const assembly = await client.createAssembly({
    uploads: {
      // Key = field name Transloadit sees; value = file content.
      // Buffer is supported in @transloadit/node v3+.
      [filename]: buffer,
    },
    params: {
      steps: {
        ":original": {
          robot: "/upload/handle",
          result: true,
        },
      },
    },
    waitForCompletion: true,
  });

  const originals = assembly.results?.[":original"];
  if (!originals || originals.length === 0) {
    throw new Error(
      `Transloadit assembly ${assembly.assembly_id} produced no :original results.`
    );
  }

  const file = originals[0];

  // The SDK types have ssl_url / name / mime / size as potentially
  // null | undefined — guard each field and throw if missing so callers
  // always receive a fully-populated result.
  if (!file.ssl_url) {
    throw new Error(
      `Transloadit result is missing ssl_url (assembly ${assembly.assembly_id}).`
    );
  }
  if (!file.name) {
    throw new Error(
      `Transloadit result is missing name (assembly ${assembly.assembly_id}).`
    );
  }
  if (!file.mime) {
    throw new Error(
      `Transloadit result is missing mime (assembly ${assembly.assembly_id}).`
    );
  }
  if (file.size == null) {
    throw new Error(
      `Transloadit result is missing size (assembly ${assembly.assembly_id}).`
    );
  }

  return {
    url: file.ssl_url,
    name: file.name,
    mime: file.mime,
    size: file.size,
  };
}

// ---------------------------------------------------------------------------
// uploadFromUrl
// ---------------------------------------------------------------------------

/**
 * Fetch a file from `sourceUrl` and re-upload it to Transloadit.
 *
 * Used inside Trigger.dev tasks (crop-image, extract-frame) to push
 * FFmpeg-processed output back to the CDN so downstream nodes get a
 * stable ssl_url instead of a local tmp path.
 */
export async function uploadFromUrl(
  sourceUrl: string,
  filename: string
): Promise<TransloaditUploadResult> {
  const response = await fetch(sourceUrl);
  if (!response.ok) {
    throw new Error(
      `Failed to fetch source URL for re-upload: ${sourceUrl} (HTTP ${response.status})`
    );
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const mimeMap: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    mp4: "video/mp4",
    mov: "video/quicktime",
    webm: "video/webm",
    m4v: "video/x-m4v",
  };
  const mimeType = mimeMap[ext] ?? "application/octet-stream";

  return uploadFileBuffer(buffer, filename, mimeType);
}