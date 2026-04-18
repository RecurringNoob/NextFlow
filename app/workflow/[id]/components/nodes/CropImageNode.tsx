"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

interface FieldProps {
  label: string;
  configKey: string;
  placeholder: string;
  data: NodeProps<NodeData>["data"];
}

function PercentField({ label, configKey, placeholder, data }: FieldProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-white/30 w-12 shrink-0">{label}</span>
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
    </div>
  );
}

export default function CropImageNode({ data }: NodeProps<NodeData>) {
  return (
    <BaseNodeWrapper
      label="Crop Image"
      typeLabel="Crop Image"
      accentColor="bg-yellow-400"
      output={data.output}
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
        <PercentField label="X" configKey="xPercent" placeholder="0" data={data} />
        <PercentField label="Y" configKey="yPercent" placeholder="0" data={data} />
        <PercentField label="Width" configKey="widthPercent" placeholder="100" data={data} />
        <PercentField label="Height" configKey="heightPercent" placeholder="100" data={data} />
      </div>
    </BaseNodeWrapper>
  );
}