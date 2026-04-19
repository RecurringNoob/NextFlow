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
import { Readable } from "stream";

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

// The @transloadit/node SDK reads `name` and `size` off the stream object
// via duck-typing to build multipart headers. These are not part of Node's
// Readable interface, so we extend it with a minimal local type rather than
// casting to `any`.
interface NamedReadable extends Readable {
  name: string;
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
 *
 * The SDK reads `name` and `size` off the Readable stream to construct the
 * correct multipart headers. Without them Transloadit returns 400.
 */
export async function uploadFileBuffer(
  buffer: Buffer,
  filename: string,
  _mimeType: string          // kept for API compatibility; SDK infers MIME from content
): Promise<TransloaditUploadResult> {
  const client = getClient();

  const stream = Readable.from(buffer) as unknown as NamedReadable;
  stream.name = filename;
  stream.size = buffer.byteLength;

  const assembly = await client.createAssembly({
    uploads: {
      file: stream,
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