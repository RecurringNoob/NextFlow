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
  Keyboard,
  Play,
  Loader2,
  Type,
  Image,
  Video,
  Cpu,
  Crop,
  Film,
  Zap,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";

export type ToolMode = "pointer" | "grab" | "scissors" | "magic" | "copy";

const NODE_ITEMS = [
  { type: "TEXT", label: "Text", icon: <Type size={13} />, color: "text-blue-400" },
  { type: "UPLOAD_IMAGE", label: "Upload Image", icon: <Image size={13} />, color: "text-green-400" },
  { type: "UPLOAD_VIDEO", label: "Upload Video", icon: <Video size={13} />, color: "text-orange-400" },
  { type: "LLM", label: "Run LLM", icon: <Cpu size={13} />, color: "text-purple-400" },
  { type: "CROP_IMAGE", label: "Crop Image", icon: <Crop size={13} />, color: "text-yellow-400" },
  { type: "EXTRACT_FRAME", label: "Extract Frame", icon: <Film size={13} />, color: "text-pink-400" },
];

interface ToolDef {
  id: ToolMode;
  icon: React.ReactNode;
  title: string;
  shortcut: string;
  description: string;
}

const TOOLS: ToolDef[] = [
  { id: "pointer", icon: <MousePointer2 size={14} />, title: "Pointer", shortcut: "V", description: "Select and move nodes" },
  { id: "grab", icon: <Hand size={14} />, title: "Pan", shortcut: "H", description: "Drag canvas to pan" },
  { id: "scissors", icon: <Scissors size={14} />, title: "Cut edges", shortcut: "C", description: "Click an edge to delete it" },
  { id: "magic", icon: <Sparkles size={14} />, title: "Box select", shortcut: "M", description: "Drag to select multiple nodes" },
  { id: "copy", icon: <Copy size={14} />, title: "Duplicate", shortcut: "D", description: "Select nodes, press D to duplicate" },
];

interface BottomToolbarProps {
  onUndo: () => void;
  onRedo: () => void;
  /** Called with no args for full run; called with nodeIds for selective run */
  onRun: (nodeIds?: string[]) => void;
  isRunning: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onAddNode: (type: string) => void;
  toolMode: ToolMode;
  onToolModeChange: (mode: ToolMode) => void;
  onDuplicate: () => void;
  /** Number of currently selected nodes — drives the split-run UI */
  selectedCount: number;
  /** IDs of currently selected nodes — passed back to onRun for selective execution */
  selectedNodeIds: string[];
}

export default function BottomToolbar({
  onUndo,
  onRedo,
  onRun,
  isRunning,
  canUndo,
  canRedo,
  onAddNode,
  toolMode,
  onToolModeChange,
  onDuplicate,
  selectedCount,
  selectedNodeIds,
}: BottomToolbarProps) {
  const [showNodeMenu, setShowNodeMenu] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showNodeMenu) return;
    function handler(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowNodeMenu(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showNodeMenu]);

  function handleCopyClick() {
    if (toolMode === "copy") onDuplicate();
    else onToolModeChange("copy");
  }

  const hasSelection = selectedCount > 0;

  return (
    <>
      {/* ── Bottom-left: Undo / Redo / Shortcuts ─────────────────────────── */}
      <div className="absolute bottom-[52px] left-4 z-20 flex items-center gap-1">
        <ToolBtn title="Undo (⌘Z)" onClick={onUndo} disabled={!canUndo}>
          <Undo2 size={13} />
        </ToolBtn>
        <ToolBtn title="Redo (⌘⇧Z)" onClick={onRedo} disabled={!canRedo}>
          <Redo2 size={13} />
        </ToolBtn>

        <div className="relative">
          <ToolBtn
            title="Keyboard shortcuts"
            onClick={() => setShowShortcuts((v) => !v)}
            active={showShortcuts}
          >
            <Keyboard size={13} />
          </ToolBtn>

          {showShortcuts && (
            <div className="absolute bottom-10 left-0 bg-[#1a1a1a] border border-white/[0.08] rounded-xl p-3 shadow-2xl shadow-black/70 min-w-[220px] z-30">
              <p className="text-[9px] font-semibold text-white/20 uppercase tracking-widest mb-2">
                Keyboard Shortcuts
              </p>
              <div className="space-y-1.5">
                {[
                  { keys: ["⌘", "Z"], label: "Undo" },
                  { keys: ["⌘", "⇧", "Z"], label: "Redo" },
                  { keys: ["Del"], label: "Delete selected" },
                  { keys: ["V"], label: "Pointer tool" },
                  { keys: ["H"], label: "Pan tool" },
                  { keys: ["C"], label: "Scissors tool" },
                  { keys: ["M"], label: "Box select tool" },
                  { keys: ["D"], label: "Duplicate / Copy mode" },
                  { keys: ["Dbl-click"], label: "Add Text node" },
                ].map(({ keys, label }) => (
                  <div key={label} className="flex items-center justify-between gap-4">
                    <span className="text-[11px] text-white/40">{label}</span>
                    <div className="flex items-center gap-0.5">
                      {keys.map((k) => (
                        <kbd
                          key={k}
                          className="text-[10px] text-white/35 bg-white/[0.05] border border-white/[0.08] px-1.5 py-0.5 rounded font-mono leading-none"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Bottom-center: Main tool pill ─────────────────────────────────── */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
        <div className="flex items-center gap-0.5 px-1.5 py-1.5 rounded-2xl bg-[#141414] border border-white/[0.08] shadow-2xl shadow-black/60">

          {/* Add node button + popover */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowNodeMenu((v) => !v)}
              title="Add node"
              className={`w-8 h-8 rounded-[10px] flex items-center justify-center transition-all duration-150 mr-0.5 ${showNodeMenu
                  ? "bg-white/[0.15] text-white"
                  : "bg-white/[0.07] hover:bg-white/[0.12] text-white/70 hover:text-white"
                }`}
            >
              <Plus size={15} />
            </button>

            {showNodeMenu && (
              <div className="absolute bottom-[calc(100%+8px)] left-0 bg-[#1a1a1a] border border-white/[0.09] rounded-xl p-1.5 shadow-2xl shadow-black/70 min-w-[164px]">
                <div className="absolute -bottom-[5px] left-[14px] w-2.5 h-2.5 rotate-45 bg-[#1a1a1a] border-r border-b border-white/[0.09]" />
                <p className="text-[9px] font-semibold text-white/20 uppercase tracking-widest px-2 pb-1 pt-0.5">
                  Add Node
                </p>
                {NODE_ITEMS.map((n) => (
                  <button
                    key={n.type}
                    onClick={() => { onAddNode(n.type); setShowNodeMenu(false); }}
                    className={`group w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/[0.06] transition-colors text-left ${n.color}`}
                  >
                    <span className="opacity-70 group-hover:opacity-100 transition-opacity">
                      {n.icon}
                    </span>
                    <span className="text-xs text-white/65 group-hover:text-white/85 transition-colors">
                      {n.label}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="w-px h-5 bg-white/[0.08] mx-0.5" />

          {/* Tool mode buttons */}
          {TOOLS.map((tool) => {
            const active = toolMode === tool.id;
            return (
              <button
                key={tool.id}
                title={`${tool.title} (${tool.shortcut}) — ${tool.description}`}
                onClick={tool.id === "copy" ? handleCopyClick : () => onToolModeChange(tool.id)}
                className={`relative w-8 h-8 rounded-[10px] flex items-center justify-center transition-all duration-100 ${active
                    ? "bg-white/[0.13] text-white shadow-sm"
                    : "text-white/35 hover:text-white/65 hover:bg-white/[0.06]"
                  }`}
              >
                {tool.icon}
                {active && (
                  <span className="absolute bottom-0.5 right-0.5 w-1 h-1 rounded-full bg-purple-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Bottom-right: Run button (split when nodes selected) ─────────── */}
      <div className="absolute bottom-4 right-4 z-20 flex flex-col items-end gap-1.5">

        {/* "Run Selected" secondary button — only visible when nodes are selected */}
        {hasSelection && !isRunning && (
          <button
            onClick={() => onRun(selectedNodeIds)}
            className="flex items-center gap-1.5 px-3 h-7 rounded-lg text-white text-[11px] font-medium
                       bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] hover:border-purple-500/40
                       transition-all duration-150 shadow-sm"
            title={`Run only the ${selectedCount} selected node${selectedCount !== 1 ? "s" : ""} (and their upstream dependencies)`}
          >
            <Zap size={10} className="text-purple-400" />
            Run selected ({selectedCount})
          </button>
        )}

        {/* Primary run button */}
        <button
          onClick={() => onRun()}
          disabled={isRunning}
          className={`relative flex items-center gap-2 px-4 h-9 rounded-xl text-white text-xs font-semibold
                      transition-all duration-200 overflow-hidden ${isRunning
              ? "bg-purple-700/70 cursor-not-allowed shadow-purple-900/20"
              : "bg-gradient-to-r from-[#8b5cf6] to-[#a78bfa] hover:brightness-110 shadow-[0_0_25px_rgba(139,92,246,0.5)] hover:shadow-[0_0_30px_rgba(139,92,246,0.7)]"
            }`}
        >
          {/* Shimmer overlay */}
          {!isRunning && (
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer pointer-events-none" />
          )}
          {isRunning ? (
            <><Loader2 size={12} className="animate-spin" /><span>Running…</span></>
          ) : (
            <><Play size={12} fill="white" /><span>Run{hasSelection ? " all" : ""}</span></>
          )}
        </button>
      </div>

      <style>{`
        @keyframes shimmer {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer { animation: shimmer 1.5s infinite; }
      `}</style>
    </>
  );
}

// ── Shared icon button ────────────────────────────────────────────────────────

function ToolBtn({
  children,
  title,
  onClick,
  disabled,
  active,
}: {
  children: React.ReactNode;
  title?: string;
  onClick?: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all duration-150
                  disabled:opacity-20 disabled:cursor-not-allowed ${active
          ? "bg-white/[0.10] border-white/[0.12] text-white/70"
          : "bg-[#141414] border-white/[0.08] text-white/35 hover:text-white/65 hover:bg-[#1c1c1c]"
        }`}
    >
      {children}
    </button>
  );
}