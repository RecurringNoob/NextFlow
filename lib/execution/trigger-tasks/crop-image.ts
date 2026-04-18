/**
 * lib/execution/trigger-tasks/crop-image.ts
 *
 * Trigger.dev task ID: "crop-image-task"
 *
 * Payload keys match the node's input handle names exactly (snake_case),
 * which is what the orchestrator passes when it calls triggerAndWait.
 */

import { task } from "@trigger.dev/sdk/v3";
import { execa } from "execa";
import { writeFile, readFile, unlink } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { randomUUID } from "crypto";
import { uploadFileBuffer } from "@/lib/transloadit";

// ---------------------------------------------------------------------------
// Types — keys must match the handle names the orchestrator passes
// ---------------------------------------------------------------------------

export interface CropImagePayload {
  image_url: string;
  x_percent?: number;
  y_percent?: number;
  width_percent?: number;
  height_percent?: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

async function getImageDimensions(
  filePath: string,
  ffprobePath: string
): Promise<[number, number]> {
  const { stdout } = await execa(ffprobePath, [
    "-v", "error",
    "-select_streams", "v:0",
    "-show_entries", "stream=width,height",
    "-of", "csv=p=0",
    filePath,
  ]);

  const parts = stdout.trim().split(",");
  const width = parseInt(parts[0], 10);
  const height = parseInt(parts[1], 10);

  if (isNaN(width) || isNaN(height) || width <= 0 || height <= 0) {
    throw new Error(
      `ffprobe could not read image dimensions. Output: "${stdout.trim()}"`
    );
  }

  return [width, height];
}

// ---------------------------------------------------------------------------
// Task
// ---------------------------------------------------------------------------

export const cropImageTask = task({
  id: "crop-image-task",

  async run(payload: CropImagePayload): Promise<string> {
    const {
      image_url,
      x_percent = 0,
      y_percent = 0,
      width_percent = 100,
      height_percent = 100,
    } = payload;

    const ffmpegPath = process.env.FFMPEG_PATH ?? "ffmpeg";
    const ffprobePath = process.env.FFPROBE_PATH ?? "ffprobe";

    // ------------------------------------------------------------------
    // 1. Validate percentage inputs
    // ------------------------------------------------------------------
    const x = clamp(x_percent, 0, 100);
    const y = clamp(y_percent, 0, 100);
    const w = clamp(width_percent, 1, 100);
    const h = clamp(height_percent, 1, 100);

    if (x + w > 100) {
      throw new Error(`x_percent (${x}) + width_percent (${w}) = ${x + w} exceeds 100.`);
    }
    if (y + h > 100) {
      throw new Error(`y_percent (${y}) + height_percent (${h}) = ${y + h} exceeds 100.`);
    }

    // ------------------------------------------------------------------
    // 2. Download source image to tmp file
    // ------------------------------------------------------------------
    const runId = randomUUID();
    const ext = image_url.split("?")[0].split(".").pop()?.toLowerCase() ?? "jpg";
    const inputPath = join(tmpdir(), `${runId}-input.${ext}`);
    const outputPath = join(tmpdir(), `${runId}-cropped.png`);

    try {
      const sourceRes = await fetch(image_url);
      if (!sourceRes.ok) {
        throw new Error(
          `Failed to fetch source image: ${image_url} (HTTP ${sourceRes.status})`
        );
      }
      await writeFile(inputPath, Buffer.from(await sourceRes.arrayBuffer()));

      // ------------------------------------------------------------------
      // 3. Get pixel dimensions via ffprobe
      // ------------------------------------------------------------------
      const [imgWidth, imgHeight] = await getImageDimensions(inputPath, ffprobePath);

      const cropX = Math.round((x / 100) * imgWidth);
      const cropY = Math.round((y / 100) * imgHeight);
      const cropW = Math.round((w / 100) * imgWidth);
      const cropH = Math.round((h / 100) * imgHeight);

      // ------------------------------------------------------------------
      // 4. Crop with FFmpeg  (crop=out_w:out_h:x:y)
      // ------------------------------------------------------------------
      await execa(ffmpegPath, [
        "-i", inputPath,
        "-vf", `crop=${cropW}:${cropH}:${cropX}:${cropY}`,
        "-frames:v", "1",
        "-y",
        outputPath,
      ]);

      // ------------------------------------------------------------------
      // 5. Upload to Transloadit and return CDN URL
      // ------------------------------------------------------------------
      const croppedBuffer = await readFile(outputPath);
      const result = await uploadFileBuffer(
        croppedBuffer,
        `cropped-${Date.now()}.png`,
        "image/png"
      );

      return result.url;
    } finally {
      await Promise.allSettled([unlink(inputPath), unlink(outputPath)]);
    }
  },
});