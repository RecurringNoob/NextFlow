"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

export default function ExtractFrameNode({ data }: NodeProps<NodeData>) {
  return (
    <BaseNodeWrapper
      label="Extract Frame"
      typeLabel="Extract Frame"
      accentColor="bg-pink-400"
      output={data.output}
      handles={[
        { id: "video_url", label: "video", type: "target", position: Position.Left, color: "#f472b6" },
        { id: "timestamp", label: "time", type: "target", position: Position.Left, color: "#f9a8d4" },
        { id: "output", label: "out", type: "source", position: Position.Right, color: "#ec4899" },
      ]}
    >
      <div className="flex items-center gap-2">
        <span className="text-[10px] text-white/30 w-16 shrink-0">Timestamp</span>
        <input
          className="flex-1 text-xs text-white/70 bg-white/[0.04] rounded-md px-2 py-1 border border-white/[0.06] outline-none focus:border-pink-500/40 placeholder:text-white/15"
          placeholder='0 or "50%"'
          value={(data.config?.timestamp as string) ?? ""}
          onChange={(e) =>
            data.onChange?.(data.id, { ...data.config, timestamp: e.target.value })
          }
        />
      </div>
      <p className="text-[9px] text-white/20 mt-1.5">
        Use a number (seconds) or a percentage like "50%"
      </p>
    </BaseNodeWrapper>
  );
}