"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

interface FieldProps {
  label: string;
  configKey: string;
  placeholder: string;
  wired: boolean;
  accentColor: string;
  data: NodeProps<NodeData>["data"];
}

function PercentField({ label, configKey, placeholder, wired, accentColor, data }: FieldProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-white/30 w-12 shrink-0">{label}</span>
      {wired ? (
        <div className="flex-1 flex items-center gap-1.5 px-2 py-1 rounded-md border border-white/[0.04] bg-white/[0.02]">
          <div className={`w-1 h-1 rounded-full ${accentColor} opacity-60 shrink-0`} />
          <span className="text-[10px] text-white/30 italic">wired</span>
        </div>
      ) : (
        <>
          <input
            type="number"
            min={0}
            max={100}
            className="flex-1 text-xs text-white/70 bg-white/[0.04] rounded-md px-2 py-1 border border-white/[0.06] outline-none focus:border-yellow-500/40 placeholder:text-white/15"
            placeholder={placeholder}
            value={(data.config?.[configKey] as string) ?? ""}
            onChange={(e) =>
              data.onChange?.(data.id, { ...data.config, [configKey]: e.target.value })
            }
          />
          <span className="text-[10px] text-white/20">%</span>
        </>
      )}
    </div>
  );
}

export default function CropImageNode({ data }: NodeProps<NodeData>) {
  const wired = new Set(data.connectedHandles ?? []);

  return (
    <BaseNodeWrapper
      label="Crop Image"
      typeLabel="Crop Image"
      accentColor="bg-yellow-400"
      output={data.output}
      runInfo={data.runInfo}
      handles={[
        { id: "image_url", label: "image", type: "target", position: Position.Left, color: "#facc15" },
        { id: "x_percent", label: "x%", type: "target", position: Position.Left, color: "#fde047" },
        { id: "y_percent", label: "y%", type: "target", position: Position.Left, color: "#fde047" },
        { id: "width_percent", label: "w%", type: "target", position: Position.Left, color: "#fde047" },
        { id: "height_percent", label: "h%", type: "target", position: Position.Left, color: "#fde047" },
        { id: "output", label: "out", type: "source", position: Position.Right, color: "#facc15" },
      ]}
    >
      <div className="space-y-1.5">
        {wired.has("image_url") ? (
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-white/[0.04] bg-white/[0.02]">
            <div className="w-1 h-1 rounded-full bg-yellow-400/50 shrink-0" />
            <span className="text-[10px] text-yellow-400/50 italic">image connected</span>
          </div>
        ) : (
          <input
            className="w-full text-xs text-white/70 bg-white/[0.04] rounded-md px-2 py-1 border border-white/[0.06] outline-none focus:border-yellow-500/40 placeholder:text-white/15"
            placeholder="Image URL..."
            value={(data.config?.imageUrl as string) ?? ""}
            onChange={(e) =>
              data.onChange?.(data.id, { ...data.config, imageUrl: e.target.value })
            }
          />
        )}
        <PercentField label="X" configKey="xPercent" placeholder="0" wired={wired.has("x_percent")} accentColor="bg-yellow-300" data={data} />
        <PercentField label="Y" configKey="yPercent" placeholder="0" wired={wired.has("y_percent")} accentColor="bg-yellow-300" data={data} />
        <PercentField label="Width" configKey="widthPercent" placeholder="100" wired={wired.has("width_percent")} accentColor="bg-yellow-300" data={data} />
        <PercentField label="Height" configKey="heightPercent" placeholder="100" wired={wired.has("height_percent")} accentColor="bg-yellow-300" data={data} />
      </div>
    </BaseNodeWrapper>
  );
}