"use client";

import { Share2, Wand2, ChevronDown, Moon, Grid2X2 } from "lucide-react";
import { useUser } from "@clerk/nextjs";

interface TopBarProps {
  workflowName: string;
  onNameChange: (name: string) => void;
}

export default function TopBar({ workflowName, onNameChange }: TopBarProps) {
  // ✅ FIX: Real Clerk user for avatar initial
  const { user } = useUser();
  const avatarInitial =
    user?.firstName?.[0]?.toUpperCase() ??
    user?.emailAddresses?.[0]?.emailAddress?.[0]?.toUpperCase() ??
    "?";

  return (
    <div className="h-12 flex items-center justify-between px-3 border-b border-white/[0.06] bg-[#0a0a0a] shrink-0 z-10 gap-3">
      {/* Left: Logo + workflow name */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.06] hover:border-white/[0.1] transition-all duration-150 group shrink-0">
          <div className="w-5 h-5 rounded-md bg-white flex items-center justify-center shadow-sm shrink-0">
            <span className="text-black font-extrabold text-[10px] tracking-tight leading-none">
              N
            </span>
          </div>
          <input
            value={workflowName}
            onChange={(e) => onNameChange(e.target.value)}
            className="bg-transparent text-white/80 group-hover:text-white text-sm font-medium outline-none min-w-0 w-[7rem] cursor-text transition-colors"
            onFocus={(e) => e.target.select()}
            onClick={(e) => e.stopPropagation()}
          />
          <ChevronDown
            size={12}
            className="text-white/30 group-hover:text-white/50 transition-colors shrink-0"
          />
        </button>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          title="Toggle theme"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-white/30 hover:text-white/70 hover:bg-white/[0.05] transition-all duration-150"
        >
          <Moon size={14} />
        </button>

        <div className="w-px h-4 bg-white/[0.07] mx-0.5" />

        <button className="flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.07] hover:border-white/[0.12] transition-all duration-150 text-white/60 hover:text-white/90 text-xs font-medium">
          <Share2 size={12} />
          Share
        </button>

        <button className="flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#1e1528] hover:bg-[#261b33] border border-purple-500/20 hover:border-purple-500/40 transition-all duration-150 text-white/80 hover:text-white text-xs font-medium shadow-sm">
          <Wand2 size={12} className="text-purple-400" />
          Turn workflow into app
        </button>

        <button
          title="App switcher"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-white/30 hover:text-white/70 hover:bg-white/[0.05] transition-all duration-150"
        >
          <Grid2X2 size={14} />
        </button>

        {/* ✅ FIX: Real Clerk avatar initial */}
        <button
          title="User menu"
          className="w-7 h-7 rounded-full bg-purple-600 hover:bg-purple-500 flex items-center justify-center text-white text-[11px] font-bold transition-colors shadow-sm shadow-purple-900/40"
        >
          {avatarInitial}
        </button>
      </div>
    </div>
  );
}