"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

export default function OutputNode({ data }: NodeProps<NodeData>) {
  return (
    <BaseNodeWrapper
      label="Output"
      typeLabel="Output"
      accentColor="bg-gray-400"
      runInfo={data.runInfo}
      handles={[
        { id: "input", label: "in", type: "target", position: Position.Left, color: "#9ca3af" },
      ]}
    >
      <div className="text-xs text-white/50 bg-white/[0.03] rounded-lg p-2 min-h-[40px] border border-white/[0.05]">
        {data.output ? (
          String(data.output)
        ) : (
          <span className="text-white/20">Waiting for input…</span>
        )}
      </div>
    </BaseNodeWrapper>
  );
}