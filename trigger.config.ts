/**
 * trigger.config.ts
 *
 * Requires: npm install @trigger.dev/build
 * (regular dependency, NOT --save-dev — the Trigger.dev CLI loads this
 *  file at runtime so @trigger.dev/build must be in dependencies, not
 *  devDependencies. If the TypeScript error persists after installing,
 *  restart your TS server.)
 *
 * FFmpeg extension:
 *   • Installs a static FFmpeg 7.x build into the deployed image
 *   • Automatically sets FFMPEG_PATH and FFPROBE_PATH env vars
 *   • crop-image.ts and extract-frame.ts read these vars via process.env
 *
 * execa in build.external:
 *   • execa uses dynamic require() internally which breaks esbuild bundling
 *   • Marking it external tells esbuild to leave it as a bare require()
 *     that resolves at runtime from node_modules
 */

import { defineConfig } from "@trigger.dev/sdk/v3";
import { ffmpeg } from "@trigger.dev/build/extensions/core";
import { prismaExtension } from "@trigger.dev/build/extensions/prisma";

export default defineConfig({
  project: "proj_jdhvqxfxhacnfrcooppm",
  maxDuration: 300,
  dirs: ["./lib/execution/trigger-tasks"],
  build: {
    extensions: [
      ffmpeg({ version: "7" }),
      prismaExtension({
        schema: "./prisma/schema.prisma",
         mode: "legacy",
      }),
    ],
    external: ["execa"],
  },
});