"use client";

import {
  Plus,
  MousePointer2,
  Hand,
  Scissors,
  Sparkles,
  Copy,
  Undo2,
  Redo2,
  Command,
  Play,
  Loader2,
} from "lucide-react";
import { useState } from "react";

interface BottomToolbarProps {
  onUndo: () => void;
  onRedo: () => void;
  onRun: () => void;
  isRunning: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onAddNode: (type: string) => void;
}

type ToolMode = "pointer" | "grab" | "scissors" | "magic" | "copy";

export default function BottomToolbar({
  onUndo,
  onRedo,
  onRun,
  isRunning,
  canUndo,
  canRedo,
  onAddNode,
}: BottomToolbarProps) {
  const [mode, setMode] = useState<ToolMode>("pointer");
  const [showNodeMenu, setShowNodeMenu] = useState(false);

  const tools: { id: ToolMode; icon: React.ReactNode; title: string }[] = [
    { id: "pointer", icon: <MousePointer2 size={14} />, title: "Pointer (V)" },
    { id: "grab", icon: <Hand size={14} />, title: "Pan (H)" },
    { id: "scissors", icon: <Scissors size={14} />, title: "Cut" },
    { id: "magic", icon: <Sparkles size={14} />, title: "Magic select" },
    { id: "copy", icon: <Copy size={14} />, title: "Duplicate" },
  ];

  return (
    <>
      {/* Undo/redo — bottom left */}
      <div className="absolute bottom-14 left-4 z-20 flex items-center gap-1">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (⌘Z)"
          className="w-8 h-8 rounded-lg bg-[#141414] border border-white/[0.08] flex items-center justify-center text-white/40 hover:text-white/70 hover:bg-[#1c1c1c] disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
        >
          <Undo2 size={13} />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (⌘⇧Z)"
          className="w-8 h-8 rounded-lg bg-[#141414] border border-white/[0.08] flex items-center justify-center text-white/40 hover:text-white/70 hover:bg-[#1c1c1c] disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
        >
          <Redo2 size={13} />
        </button>
        <button
          title="Keyboard shortcuts"
          className="w-8 h-8 rounded-lg bg-[#141414] border border-white/[0.08] flex items-center justify-center text-white/40 hover:text-white/70 hover:bg-[#1c1c1c] transition-colors"
        >
          <Command size={13} />
        </button>
      </div>

      {/* Main center toolbar pill */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center">
        <div className="flex items-center gap-0.5 px-2 py-1.5 rounded-2xl bg-[#141414] border border-white/[0.08] shadow-2xl">
          {/* Add node button */}
          <div className="relative">
            <button
              onClick={() => setShowNodeMenu((v) => !v)}
              title="Add node"
              className="w-9 h-9 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] flex items-center justify-center text-white transition-colors mr-1"
            >
              <Plus size={16} />
            </button>

            {/* Node type popover */}
            {showNodeMenu && (
              <div
                className="absolute bottom-12 left-0 bg-[#1a1a1a] border border-white/[0.08] rounded-xl p-1.5 shadow-2xl min-w-[160px]"
                onMouseLeave={() => setShowNodeMenu(false)}
              >
                {[
                  { type: "TEXT", label: "Text", color: "text-blue-400" },
                  { type: "UPLOAD_IMAGE", label: "Upload Image", color: "text-green-400" },
                  { type: "UPLOAD_VIDEO", label: "Upload Video", color: "text-orange-400" },
                  { type: "LLM", label: "Run LLM", color: "text-purple-400" },
                  { type: "CROP_IMAGE", label: "Crop Image", color: "text-yellow-400" },
                  { type: "EXTRACT_FRAME", label: "Extract Frame", color: "text-pink-400" },
                ].map((n) => (
                  <button
                    key={n.type}
                    onClick={() => { onAddNode(n.type); setShowNodeMenu(false); }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs hover:bg-white/[0.06] transition-colors ${n.color}`}
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="w-px h-5 bg-white/[0.08] mx-0.5" />

          {/* Tool buttons */}
          {tools.map((tool) => (
            <button
              key={tool.id}
              title={tool.title}
              onClick={() => setMode(tool.id)}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${mode === tool.id
                  ? "bg-white/[0.12] text-white"
                  : "text-white/40 hover:text-white/70 hover:bg-white/[0.06]"
                }`}
            >
              {tool.icon}
            </button>
          ))}
        </div>
      </div>

      {/* Run button — bottom right */}
      <div className="absolute bottom-5 right-4 z-20">
        <button
          onClick={onRun}
          disabled={isRunning}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors text-white text-xs font-medium shadow-lg shadow-purple-500/20"
        >
          {isRunning ? (
            <>
              <Loader2 size={13} className="animate-spin" />
              Running…
            </>
          ) : (
            <>
              <Play size={13} fill="white" />
              Run
            </>
          )}
        </button>
      </div>
    </>
  );
}