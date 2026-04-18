"use client";

import { type ReactNode } from "react";
import { Handle, Position } from "reactflow";

interface NodeHandle {
  id: string;
  label: string;
  type: "source" | "target";
  position: Position;
  color?: string;
}

interface BaseNodeWrapperProps {
  label: string;
  typeLabel: string;
  accentColor: string;
  children: ReactNode;
  handles?: NodeHandle[];
  output?: unknown;
  isRunning?: boolean;
  width?: number;
}

export default function BaseNodeWrapper({
  label,
  typeLabel,
  accentColor,
  children,
  handles = [],
  output,
  isRunning,
  width = 220,
}: BaseNodeWrapperProps) {
  return (
    <div
      style={{ width }}
      className={`relative rounded-xl bg-[#161616] border transition-all duration-150 ${isRunning
          ? "border-purple-500 shadow-[0_0_0_1px_#8b5cf6,0_0_20px_4px_rgba(139,92,246,0.35)]"
          : "border-white/[0.08] hover:border-white/[0.14]"
        }`}
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-2 border-b border-white/[0.05]">
        <div className={`w-2 h-2 rounded-full ${accentColor}`} />
        <span className="text-[10px] font-medium text-white/40 uppercase tracking-wider">{typeLabel}</span>
        {isRunning && (
          <div className="ml-auto w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
        )}
      </div>

      {/* Body */}
      <div className="p-3">
        {label && label !== typeLabel && (
          <p className="text-[11px] text-white/50 mb-2 truncate">{label}</p>
        )}
        {children}
      </div>

      {/* Output */}
      {output !== undefined && output !== null && (
        <div className="px-3 pb-3">
          <div className="text-[10px] text-green-400/80 bg-green-500/[0.07] rounded-lg p-2 border border-green-500/10 break-words max-h-24 overflow-y-auto">
            {String(output)}
          </div>
        </div>
      )}

      {/* Handles */}
      {handles.map((h) => (
        <Handle
          key={h.id}
          id={h.id}
          type={h.type}
          position={h.position}
          style={{
            background: h.color ?? "#8b5cf6",
            border: "2px solid #0a0a0a",
            width: 10,
            height: 10,
          }}
        />
      ))}
    </div>
  );
}