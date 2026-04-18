"use client";

import { Share2, Wand2, ChevronDown, Moon } from "lucide-react";

interface TopBarProps {
  workflowName: string;
  onNameChange: (name: string) => void;
}

export default function TopBar({ workflowName, onNameChange }: TopBarProps) {
  return (
    <div className="h-12 flex items-center justify-between px-3 border-b border-white/[0.06] bg-[#0a0a0a] shrink-0 z-10">
      {/* Left: Logo + workflow name */}
      <div className="flex items-center gap-2">
        <button className="flex items-center gap-2 px-2 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 transition-colors">
          <div className="w-5 h-5 rounded-md bg-white flex items-center justify-center">
            <span className="text-black font-bold text-[10px]">N</span>
          </div>
          <input
            value={workflowName}
            onChange={e => onNameChange(e.target.value)}
            className="bg-transparent text-white text-sm font-medium outline-none w-24 cursor-text"
            onFocus={e => e.target.select()}
          />
          <ChevronDown size={13} className="text-white/40" />
        </button>
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-2">
        <button className="p-2 rounded-lg hover:bg-white/[0.06] transition-colors text-white/60 hover:text-white/90">
          <Moon size={15} />
        </button>
        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/10 transition-colors text-white/70 hover:text-white text-xs font-medium">
          <Share2 size={12} />
          Share
        </button>
        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] transition-colors text-white text-xs font-medium border border-white/[0.08]">
          <Wand2 size={12} className="text-purple-400" />
          Turn workflow into app
        </button>
        <button className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/10 transition-colors flex items-center justify-center">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <rect x="1" y="1" width="5" height="5" rx="1" fill="white" fillOpacity="0.5" />
            <rect x="8" y="1" width="5" height="5" rx="1" fill="white" fillOpacity="0.5" />
            <rect x="1" y="8" width="5" height="5" rx="1" fill="white" fillOpacity="0.5" />
            <rect x="8" y="8" width="5" height="5" rx="1" fill="white" fillOpacity="0.5" />
          </svg>
        </button>
        <button className="w-7 h-7 rounded-full bg-purple-600 flex items-center justify-center text-white text-xs font-bold">
          E
        </button>
      </div>
    </div>
  );
}