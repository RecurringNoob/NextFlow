"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Type,
  Image,
  Video,
  Cpu,
  Crop,
  Film,
  Search,
  ChevronLeft,
  ChevronRight,
  Home,
  Zap,
} from "lucide-react";

interface NodeTypeItem {
  type: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  description: string;
}

const NODE_TYPES: NodeTypeItem[] = [
  { type: "TEXT",         label: "Text",          icon: <Type size={13} />,  color: "text-blue-400",   bgColor: "bg-blue-500/10 group-hover:bg-blue-500/15",   description: "Static text input" },
  { type: "UPLOAD_IMAGE", label: "Upload Image",  icon: <Image size={13} />, color: "text-green-400",  bgColor: "bg-green-500/10 group-hover:bg-green-500/15",  description: "JPG, PNG, WebP" },
  { type: "UPLOAD_VIDEO", label: "Upload Video",  icon: <Video size={13} />, color: "text-orange-400", bgColor: "bg-orange-500/10 group-hover:bg-orange-500/15", description: "MP4, MOV, WebM" },
  { type: "LLM",          label: "Run Any LLM",   icon: <Cpu size={13} />,   color: "text-purple-400", bgColor: "bg-purple-500/10 group-hover:bg-purple-500/15", description: "Gemini, GPT, Claude" },
  { type: "CROP_IMAGE",   label: "Crop Image",    icon: <Crop size={13} />,  color: "text-yellow-400", bgColor: "bg-yellow-500/10 group-hover:bg-yellow-500/15", description: "FFmpeg crop" },
  { type: "EXTRACT_FRAME",label: "Extract Frame", icon: <Film size={13} />,  color: "text-pink-400",   bgColor: "bg-pink-500/10 group-hover:bg-pink-500/15",    description: "Video → image" },
];

interface LeftSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onAddNode?: (type: string) => void;
}

export default function LeftSidebar({ collapsed, onToggle, onAddNode }: LeftSidebarProps) {
  const [search, setSearch] = useState("");
  const router = useRouter();

  const filtered = NODE_TYPES.filter(
    (n) =>
      n.label.toLowerCase().includes(search.toLowerCase()) ||
      n.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div
      className={`relative flex flex-col border-r border-white/[0.06] bg-[#0f0f0f] shrink-0 overflow-visible transition-[width] duration-200 ease-in-out ${
        collapsed ? "w-12" : "w-56"
      }`}
    >
      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-[18px] z-20 w-6 h-6 rounded-full bg-[#1c1c1c] border border-white/[0.1] flex items-center justify-center text-white/35 hover:text-white/70 hover:bg-[#252525] transition-all duration-150 shadow-md"
      >
        {collapsed ? <ChevronRight size={10} /> : <ChevronLeft size={10} />}
      </button>

      {collapsed ? (
        <div className="flex flex-col items-center gap-0.5 pt-2.5 px-1.5">
          {/* Home → /dashboard */}
          <button
            title="Dashboard"
            onClick={() => router.push("/dashboard")}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-white/35 hover:text-white/70 hover:bg-white/[0.05] transition-all duration-150"
          >
            <Home size={14} />
          </button>

          <div className="w-5 h-px bg-white/[0.07] my-1" />

          {NODE_TYPES.map((n) => (
            <button
              key={n.type}
              title={n.label}
              onClick={() => onAddNode?.(n.type)}
              className={`w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/[0.06] transition-all duration-150 ${n.color}`}
            >
              {n.icon}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1 px-2.5 pt-2.5 pb-2">
            {/* Home → /dashboard */}
            <button
              title="Dashboard"
              onClick={() => router.push("/dashboard")}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white/35 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150"
            >
              <Home size={13} />
            </button>
            <button
              title="Workflows"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white/35 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150"
            >
              <Zap size={13} />
            </button>
          </div>

          <div className="px-2.5 pb-2">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] focus-within:border-white/[0.12] focus-within:bg-white/[0.06] transition-all duration-150">
              <Search size={11} className="text-white/25 shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search nodes…"
                className="bg-transparent text-white/70 text-xs outline-none w-full placeholder:text-white/22 leading-none"
              />
            </div>
          </div>

          <div className="px-3 pb-1">
            <span className="text-[10px] font-semibold text-white/22 uppercase tracking-widest">
              Quick Access
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-1.5 pb-3 space-y-px">
            {filtered.map((item) => (
              <button
                key={item.type}
                onClick={() => onAddNode?.(item.type)}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("nodeType", item.type);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                className="group w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-white/[0.08] hover:shadow-[0_2px_10px_rgba(0,0,0,0.4)] active:bg-white/[0.08] transition-all duration-100 text-left cursor-grab active:cursor-grabbing"
              >
                <div
                  className={`w-[26px] h-[26px] rounded-md flex items-center justify-center shrink-0 transition-all duration-150 ${item.bgColor} ${item.color}`}
                >
                  {item.icon}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[12px] text-white/70 group-hover:text-white/85 font-medium leading-none mb-[3px] truncate transition-colors duration-100">
                    {item.label}
                  </div>
                  <div className="text-[10px] text-white/28 group-hover:text-white/38 leading-none truncate transition-colors duration-100">
                    {item.description}
                  </div>
                </div>

                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 shrink-0">
                  <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                    <circle cx="3" cy="3" r="1" fill="rgba(255,255,255,0.2)" />
                    <circle cx="7" cy="3" r="1" fill="rgba(255,255,255,0.2)" />
                    <circle cx="3" cy="7" r="1" fill="rgba(255,255,255,0.2)" />
                    <circle cx="7" cy="7" r="1" fill="rgba(255,255,255,0.2)" />
                  </svg>
                </div>
              </button>
            ))}

            {filtered.length === 0 && (
              <p className="text-[11px] text-white/20 px-2 py-4 text-center">
                No nodes found
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}