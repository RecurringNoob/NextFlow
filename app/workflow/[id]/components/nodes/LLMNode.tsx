"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

const LLM_MODELS = [
  "gemini-2.0-flash",
  "gemini-1.5-pro",
  "gemini-1.5-flash",
  "gemini-1.0-pro",
];

export default function LLMNode({ data }: NodeProps<NodeData>) {
  return (
    <BaseNodeWrapper
      label="Run LLM"
      typeLabel="Run LLM"
      accentColor="bg-purple-400"
      output={data.output}
      width={260}
      handles={[
        { id: "system_prompt", label: "system", type: "target", position: Position.Left, color: "#a78bfa" },
        { id: "user_message", label: "message", type: "target", position: Position.Left, color: "#c4b5fd" },
        { id: "images", label: "images", type: "target", position: Position.Left, color: "#ddd6fe" },
        { id: "output", label: "out", type: "source", position: Position.Right, color: "#8b5cf6" },
      ]}
    >
      <div className="space-y-2">
        <select
          className="w-full text-xs text-white/70 bg-white/[0.05] rounded-lg px-2 py-1.5 border border-white/[0.06] outline-none focus:border-purple-500/50"
          value={(data.config?.model as string) ?? LLM_MODELS[0]}
          onChange={(e) =>
            data.onChange?.(data.id, { ...data.config, model: e.target.value })
          }
        >
          {LLM_MODELS.map((m) => (
            <option key={m} value={m} className="bg-[#1a1a1a]">
              {m}
            </option>
          ))}
        </select>

        <textarea
          className="w-full text-xs text-white/80 bg-white/[0.04] rounded-lg p-2 outline-none resize-none border border-white/[0.06] focus:border-purple-500/50 placeholder:text-white/20"
          placeholder="User message (or connect a Text node)..."
          rows={3}
          value={(data.config?.userMessage as string) ?? ""}
          onChange={(e) =>
            data.onChange?.(data.id, { ...data.config, userMessage: e.target.value })
          }
        />
      </div>

      {/* Handle labels on the left */}
      <div className="absolute left-[-68px] top-10 flex flex-col gap-[14px] text-right pointer-events-none">
        <span className="text-[9px] text-white/25">system</span>
        <span className="text-[9px] text-white/25">message</span>
        <span className="text-[9px] text-white/25">images</span>
      </div>
    </BaseNodeWrapper>
  );
}