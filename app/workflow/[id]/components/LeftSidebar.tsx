"use client";

import { useState } from "react";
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
  description: string;
}

const NODE_TYPES: NodeTypeItem[] = [
  {
    type: "TEXT",
    label: "Text",
    icon: <Type size={14} />,
    color: "text-blue-400",
    description: "Static text input",
  },
  {
    type: "UPLOAD_IMAGE",
    label: "Upload Image",
    icon: <Image size={14} />,
    color: "text-green-400",
    description: "JPG, PNG, WebP",
  },
  {
    type: "UPLOAD_VIDEO",
    label: "Upload Video",
    icon: <Video size={14} />,
    color: "text-orange-400",
    description: "MP4, MOV, WebM",
  },
  {
    type: "LLM",
    label: "Run Any LLM",
    icon: <Cpu size={14} />,
    color: "text-purple-400",
    description: "Gemini, GPT, Claude",
  },
  {
    type: "CROP_IMAGE",
    label: "Crop Image",
    icon: <Crop size={14} />,
    color: "text-yellow-400",
    description: "FFmpeg crop",
  },
  {
    type: "EXTRACT_FRAME",
    label: "Extract Frame",
    icon: <Film size={14} />,
    color: "text-pink-400",
    description: "Video → image",
  },
];

interface LeftSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onAddNode?: (type: string) => void;
}

export default function LeftSidebar({ collapsed, onToggle, onAddNode }: LeftSidebarProps) {
  const [search, setSearch] = useState("");

  const filtered = NODE_TYPES.filter(
    (n) =>
      n.label.toLowerCase().includes(search.toLowerCase()) ||
      n.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div
      className={`relative flex flex-col border-r border-white/[0.06] bg-[#0f0f0f] transition-all duration-200 shrink-0 ${collapsed ? "w-12" : "w-56"
        }`}
    >
      {/* Toggle button */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-4 z-20 w-6 h-6 rounded-full bg-[#1a1a1a] border border-white/[0.1] flex items-center justify-center text-white/40 hover:text-white/80 transition-colors"
      >
        {collapsed ? <ChevronRight size={11} /> : <ChevronLeft size={11} />}
      </button>

      {collapsed ? (
        /* Collapsed: icon-only mode */
        <div className="flex flex-col items-center gap-1 pt-3 px-1">
          <button className="w-9 h-9 rounded-lg flex items-center justify-center text-white/40 hover:text-white/80 hover:bg-white/[0.06] transition-colors">
            <Home size={15} />
          </button>
          <div className="w-6 h-px bg-white/[0.06] my-1" />
          {NODE_TYPES.map((n) => (
            <button
              key={n.type}
              title={n.label}
              onClick={() => onAddNode?.(n.type)}
              className={`w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/[0.06] transition-colors ${n.color}`}
            >
              {n.icon}
            </button>
          ))}
        </div>
      ) : (
        /* Expanded mode */
        <>
          {/* Nav icons */}
          <div className="flex items-center gap-1 px-3 pt-3 pb-2">
            <button className="w-7 h-7 rounded-lg flex items-center justify-center text-white/40 hover:text-white/70 hover:bg-white/[0.06] transition-colors">
              <Home size={13} />
            </button>
            <button className="w-7 h-7 rounded-lg flex items-center justify-center text-white/40 hover:text-white/70 hover:bg-white/[0.06] transition-colors">
              <Zap size={13} />
            </button>
          </div>

          {/* Search */}
          <div className="px-3 pb-2">
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/[0.06]">
              <Search size={11} className="text-white/30 shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search nodes..."
                className="bg-transparent text-white/70 text-xs outline-none w-full placeholder:text-white/25"
              />
            </div>
          </div>

          {/* Quick Access label */}
          <div className="px-3 pb-1.5">
            <span className="text-[10px] font-medium text-white/25 uppercase tracking-wider">
              Quick Access
            </span>
          </div>

          {/* Node type buttons */}
          <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5">
            {filtered.map((item) => (
              <button
                key={item.type}
                onClick={() => onAddNode?.(item.type)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/[0.06] transition-colors group text-left"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("nodeType", item.type);
                }}
              >
                <div
                  className={`w-6 h-6 rounded-md flex items-center justify-center bg-white/[0.05] group-hover:bg-white/[0.08] transition-colors shrink-0 ${item.color}`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-white/75 font-medium leading-none mb-0.5 truncate">
                    {item.label}
                  </div>
                  <div className="text-[10px] text-white/30 leading-none truncate">
                    {item.description}
                  </div>
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="text-[11px] text-white/25 px-2 py-3 text-center">
                No nodes found
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}