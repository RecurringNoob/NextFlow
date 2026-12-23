"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

export default function ExtractFrameNode({ data }: NodeProps<NodeData>) {
  const wired = new Set(data.connectedHandles ?? []);
  const videoWired = wired.has("video_url");
  const timestampWired = wired.has("timestamp");

  return (
    <BaseNodeWrapper
      label="Extract Frame"
      typeLabel="Extract Frame"
      accentColor="bg-pink-400"
      output={data.output}
      runInfo={data.runInfo}
      handles={[
        {
          id: "video_url",
          label: "video",
          type: "target",
          position: Position.Left,
          color: "#f472b6",
        },
        {
          id: "timestamp",
          label: "time",
          type: "target",
          position: Position.Left,
          color: "#f9a8d4",
        },
        {
          id: "output",
          label: "out",
          type: "source",
          position: Position.Right,
          color: "#ec4899",
        },
      ]}
    >
      <div className="space-y-1.5">
        {/* Video URL field */}
        {videoWired ? (
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-white/[0.04] bg-white/[0.02]">
            <div className="w-1 h-1 rounded-full bg-pink-400/50 shrink-0" />
            <span className="text-[10px] text-pink-400/60 italic">
              video connected
            </span>
          </div>
        ) : (
          <input
            className="w-full text-xs text-white/70 bg-white/[0.04] rounded-md px-2 py-1 border border-white/[0.06] outline-none focus:border-pink-500/40 placeholder:text-white/15"
            placeholder="Video URL..."
            value={(data.config?.videoUrl as string) ?? ""}
            onChange={(e) =>
              data.onChange?.(data.id, {
                ...data.config,
                videoUrl: e.target.value,
              })
            }
          />
        )}

        {/* Timestamp field */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-white/30 w-16 shrink-0">
            Timestamp
          </span>
          {timestampWired ? (
            <div className="flex-1 flex items-center gap-1.5 px-2 py-1 rounded-md border border-white/[0.04] bg-white/[0.02]">
              <div className="w-1 h-1 rounded-full bg-pink-400/50 shrink-0" />
              <span className="text-[10px] text-pink-400/60 italic">wired</span>
            </div>
          ) : (
            <input
              className="flex-1 text-xs text-white/70 bg-white/[0.04] rounded-md px-2 py-1 border border-white/[0.06] outline-none focus:border-pink-500/40 placeholder:text-white/15"
              placeholder='0 or "50%"'
              value={(data.config?.timestamp as string) ?? ""}
              onChange={(e) =>
                data.onChange?.(data.id, {
                  ...data.config,
                  timestamp: e.target.value,
                })
              }
            />
          )}
        </div>
      </div>

      <p className="text-[9px] text-white/20 mt-1.5">
        Number (seconds) or percentage like &quot;50%&quot;
      </p>
    </BaseNodeWrapper>
  );
}