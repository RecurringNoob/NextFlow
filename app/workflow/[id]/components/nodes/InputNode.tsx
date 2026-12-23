"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

export default function InputNode({ data }: NodeProps<NodeData>) {
  return (
    <BaseNodeWrapper
      label="Input"
      typeLabel="Input"
      accentColor="bg-blue-400"
      output={data.output}
      runInfo={data.runInfo}
      handles={[
        { id: "output", label: "out", type: "source", position: Position.Right, color: "#60a5fa" },
      ]}
    >
      <textarea
        className="w-full text-xs text-white/80 bg-white/[0.04] rounded-lg p-2 outline-none resize-none border border-white/[0.06] focus:border-blue-500/50 placeholder:text-white/20 min-h-[60px]"
        placeholder="Enter input..."
        value={(data.config?.text as string) ?? ""}
        onChange={(e) =>
          data.onChange?.(data.id, { ...data.config, text: e.target.value })
        }
      />
    </BaseNodeWrapper>
  );
}