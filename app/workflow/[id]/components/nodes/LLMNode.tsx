"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

const LLM_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
];
export default function LLMNode({ data }: NodeProps<NodeData>) {
  const wired = new Set(data.connectedHandles ?? []);
  const systemWired = wired.has("system_prompt");
  const messageWired = wired.has("user_message");

  return (
    <BaseNodeWrapper
      label="Run LLM"
      typeLabel="LLM"
      accentColor="bg-purple-400"
      output={data.output}
      runInfo={data.runInfo}
      width={260}
      handles={[
        { id: "system_prompt", label: "system", type: "target", position: Position.Left, color: "#a78bfa" },
        { id: "user_message", label: "message", type: "target", position: Position.Left, color: "#c4b5fd" },
        { id: "images", label: "images", type: "target", position: Position.Left, color: "#ddd6fe" },
        { id: "output", label: "out", type: "source", position: Position.Right, color: "#8b5cf6" },
      ]}
    >
      <div className="space-y-2">
        {/* Model selector */}
        <select
          className="w-full text-xs text-white/70 bg-white/[0.05] rounded-lg px-2 py-1.5 border border-white/[0.06] outline-none focus:border-purple-500/50"
          value={
            // Show what will actually run for workflows saved with older model IDs
            LLM_MODELS.includes(data.config?.model as string)
              ? (data.config?.model as string)
              : String(data.config?.model ?? "").endsWith("-lite")
                ? "gemini-3.5-flash-lite"
                : "gemini-3.8-flash"
          }
          onChange={(e) =>
            data.onChange?.(data.id, { ...data.config, model: e.target.value })
          }
        >
          {LLM_MODELS.map((m) => (
            <option key={m} value={m} className="bg-[#1a1a1a]">{m}</option>
          ))}
        </select>

        <label className="nodrag flex items-center gap-1.5 text-[10px] text-white/40">
          <input
            type="checkbox"
            checked={data.config?.cache !== false}
            onChange={(e) =>
              data.onChange?.(data.id, { ...data.config, cache: e.target.checked })
            }
          />
          Reuse result if inputs are unchanged
        </label>

        {/* System prompt — only show when not wired */}
        {systemWired ? (
          <WiredField label="system prompt" color="text-purple-400/60" />
        ) : (
          <textarea
            className="w-full text-xs text-white/80 bg-white/[0.04] rounded-lg p-2 outline-none resize-none border border-white/[0.06] focus:border-purple-500/50 placeholder:text-white/20"
            placeholder="System prompt (optional)..."
            rows={2}
            value={(data.config?.systemPrompt as string) ?? ""}
            onChange={(e) =>
              data.onChange?.(data.id, { ...data.config, systemPrompt: e.target.value })
            }
          />
        )}

        {/* User message — only show when not wired */}
        {messageWired ? (
          <WiredField label="user message" color="text-purple-300/60" />
        ) : (
          <textarea
            className="w-full text-xs text-white/80 bg-white/[0.04] rounded-lg p-2 outline-none resize-none border border-white/[0.06] focus:border-purple-500/50 placeholder:text-white/20"
            placeholder="User message (or connect a Text node)..."
            rows={3}
            value={(data.config?.userMessage as string) ?? ""}
            onChange={(e) =>
              data.onChange?.(data.id, { ...data.config, userMessage: e.target.value })
            }
          />
        )}
      </div>
    </BaseNodeWrapper>
  );
}

function WiredField({ label, color }: { label: string; color: string }) {
  return (
    <div className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-white/[0.04] bg-white/[0.02]`}>
      <div className="w-1 h-1 rounded-full bg-purple-400/50 shrink-0" />
      <span className={`text-[10px] ${color} italic`}>
        {label} connected
      </span>
    </div>
  );
}