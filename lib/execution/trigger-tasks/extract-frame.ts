/**
 * lib/execution/trigger-tasks/extract-frame.ts
 *
 * Trigger.dev task ID: "extract-frame-task"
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

export interface ExtractFramePayload {
  video_url: string;
  timestamp?: number | string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function getVideoDuration(
  filePath: string,
  ffprobePath: string
): Promise<number> {
  const { stdout } = await execa(ffprobePath, [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);

  const dur = parseFloat(stdout.trim());
  if (isNaN(dur) || dur <= 0) {
    throw new Error(
      `ffprobe could not determine video duration. Output: "${stdout.trim()}"`
    );
  }
  return dur;
}

function resolveTimestamp(
  raw: number | string | undefined,
  durationSec: number
): number {
  if (raw === undefined || raw === null || raw === "") return 0;
  if (typeof raw === "number") return Math.max(0, raw);

  const trimmed = String(raw).trim();

  if (trimmed.endsWith("%")) {
    const pct = parseFloat(trimmed);
    if (isNaN(pct)) return 0;
    // Clamp to 99.9% — seeking exactly to the end often yields no frame
    return Math.max(0, (Math.min(pct, 99.9) / 100) * durationSec);
  }

  const secs = parseFloat(trimmed);
  return isNaN(secs) ? 0 : Math.max(0, secs);
}

// ---------------------------------------------------------------------------
// Task
// ---------------------------------------------------------------------------

export const extractFrameTask = task({
  id: "extract-frame-task",

  async run(payload: ExtractFramePayload): Promise<string> {
    const { video_url, timestamp } = payload;

    const ffmpegPath = process.env.FFMPEG_PATH ?? "ffmpeg";
    const ffprobePath = process.env.FFPROBE_PATH ?? "ffprobe";

    const runId = randomUUID();
    const videoExt =
      video_url.split("?")[0].split(".").pop()?.toLowerCase() ?? "mp4";
    const videoPath = join(tmpdir(), `${runId}-input.${videoExt}`);
    const framePath = join(tmpdir(), `${runId}-frame.jpg`);

    try {
      // ----------------------------------------------------------------
      // 1. Download source video to tmp file
      // ----------------------------------------------------------------
      const videoRes = await fetch(video_url);
      if (!videoRes.ok) {
        throw new Error(
          `Failed to fetch source video: ${video_url} (HTTP ${videoRes.status})`
        );
      }
      await writeFile(videoPath, Buffer.from(await videoRes.arrayBuffer()));

      // ----------------------------------------------------------------
      // 2. Resolve timestamp → seconds
      //    Only run ffprobe when we actually need the duration (% case)
      // ----------------------------------------------------------------
      const rawStr = String(timestamp ?? "").trim();
      const needsDuration =
        timestamp !== undefined && timestamp !== "" && rawStr.endsWith("%");

      let targetSec: number;
      if (needsDuration) {
        const duration = await getVideoDuration(videoPath, ffprobePath);
        targetSec = resolveTimestamp(timestamp, duration);
      } else {
        targetSec = resolveTimestamp(timestamp, 0);
      }

      // ----------------------------------------------------------------
      // 3. Extract frame with FFmpeg
      //
      //    -ss before -i  → fast input seeking
      //    -frames:v 1    → one frame only
      //    -q:v 2         → JPEG quality (1–31, lower = better)
      //    -f image2      → single image muxer
      //    -y             → overwrite without prompt
      // ----------------------------------------------------------------
      await execa(ffmpegPath, [
        "-ss", String(targetSec),
        "-i", videoPath,
        "-frames:v", "1",
        "-q:v", "2",
        "-f", "image2",
        "-y",
        framePath,
      ]);

      // ----------------------------------------------------------------
      // 4. Upload frame to Transloadit and return CDN URL
      // ----------------------------------------------------------------
      const frameBuffer = await readFile(framePath);
      const result = await uploadFileBuffer(
        frameBuffer,
        `frame-${Date.now()}.jpg`,
        "image/jpeg"
      );

      return result.url;
    } finally {
      await Promise.allSettled([unlink(videoPath), unlink(framePath)]);
    }
  },
});