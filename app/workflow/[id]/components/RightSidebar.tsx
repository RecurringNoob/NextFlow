"use client";

import { useEffect, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronLeft,
  History,
} from "lucide-react";

interface NodeRunRecord {
  nodeId: string;
  nodeType: string;
  status: "success" | "failed" | "running";
  durationMs?: number;
  input?: string | number | null;
  output?: string | number | null;
  error?: string;
}

interface WorkflowRunRecord {
  id: string;
  createdAt: string;
  status: "success" | "failed" | "partial" | "running";
  durationMs?: number;
  scope: "full" | "partial" | "single";
  nodeRuns?: NodeRunRecord[];
}

interface RightSidebarProps {
  workflowId: string;
  collapsed: boolean;
  onToggle: () => void;
}

function statusIcon(status: string) {
  if (status === "success") return <CheckCircle2 size={12} className="text-green-400 shrink-0" />;
  if (status === "failed") return <XCircle size={12} className="text-red-400 shrink-0" />;
  if (status === "running") return <Loader2 size={12} className="text-yellow-400 shrink-0 animate-spin" />;
  return <div className="w-3 h-3 rounded-full bg-yellow-400/60 shrink-0" />;
}

function statusBadge(status: string) {
  const base = "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium";
  if (status === "success") return <span className={`${base} bg-green-500/10 text-green-400`}>success</span>;
  if (status === "failed") return <span className={`${base} bg-red-500/10 text-red-400`}>failed</span>;
  if (status === "running") return <span className={`${base} bg-yellow-500/10 text-yellow-400`}>running</span>;
  return <span className={`${base} bg-yellow-500/10 text-yellow-400`}>partial</span>;
}

function formatDuration(ms?: number) {
  if (!ms) return "";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDate(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Today";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function RunEntry({ run }: { run: WorkflowRunRecord }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border border-white/[0.06] rounded-lg overflow-hidden mb-1.5">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-white/[0.04] transition-colors text-left"
      >
        {statusIcon(run.status)}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {statusBadge(run.status)}
            <span className="text-[10px] text-white/30">{run.scope}</span>
          </div>
          <div className="text-[10px] text-white/30 mt-0.5 flex items-center gap-1">
            <Clock size={9} />
            {formatDate(run.createdAt)} {formatTime(run.createdAt)}
            {run.durationMs && <span className="ml-1">· {formatDuration(run.durationMs)}</span>}
          </div>
        </div>
        {expanded ? (
          <ChevronDown size={12} className="text-white/30 shrink-0" />
        ) : (
          <ChevronRight size={12} className="text-white/30 shrink-0" />
        )}
      </button>

      {expanded && run.nodeRuns && run.nodeRuns.length > 0 && (
        <div className="border-t border-white/[0.06] px-3 py-2 space-y-2 bg-white/[0.02]">
          {run.nodeRuns.map((nr) => (
            <div key={nr.nodeId} className="flex items-start gap-2">
              {statusIcon(nr.status)}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-white/60 font-medium truncate">{nr.nodeType}</span>
                  <span className="text-[10px] text-white/25">{nr.nodeId.slice(0, 6)}</span>
                  {nr.durationMs && (
                    <span className="text-[10px] text-white/25 ml-auto shrink-0">
                      {formatDuration(nr.durationMs)}
                    </span>
                  )}
                </div>
                {nr.output !== undefined && nr.output !== null && (
                  <div className="text-[10px] text-white/40 mt-0.5 truncate">
                    → {String(nr.output as string | number).slice(0, 80)}
                  </div>
                )}
                {nr.error && (
                  <div className="text-[10px] text-red-400/70 mt-0.5 truncate">
                    ✕ {nr.error}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function RightSidebar({ workflowId, collapsed, onToggle }: RightSidebarProps) {
  const [runs, setRuns] = useState<WorkflowRunRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (collapsed) return;
    setLoading(true);
    fetch(`/api/workflows/${workflowId}/runs`)
      .then((r) => r.json())
      .then((data) => setRuns(Array.isArray(data) ? data : []))
      .catch(() => setRuns([]))
      .finally(() => setLoading(false));
  }, [workflowId, collapsed]);

  return (
    <div
      className={`relative flex flex-col border-l border-white/[0.06] bg-[#0f0f0f] transition-all duration-200 shrink-0 ${collapsed ? "w-12" : "w-60"
        }`}
    >
      {/* Toggle */}
      <button
        onClick={onToggle}
        className="absolute -left-3 top-4 z-20 w-6 h-6 rounded-full bg-[#1a1a1a] border border-white/[0.1] flex items-center justify-center text-white/40 hover:text-white/80 transition-colors"
      >
        {collapsed ? <ChevronLeft size={11} /> : <ChevronRight size={11} />}
      </button>

      {collapsed ? (
        <div className="flex flex-col items-center pt-3">
          <button className="w-9 h-9 rounded-lg flex items-center justify-center text-white/40 hover:text-white/70 hover:bg-white/[0.06] transition-colors">
            <History size={15} />
          </button>
        </div>
      ) : (
        <>
          <div className="px-3 py-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <History size={13} className="text-white/40" />
              <span className="text-xs font-medium text-white/60">Run History</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {loading ? (
              <div className="flex items-center justify-center pt-8">
                <Loader2 size={16} className="text-white/20 animate-spin" />
              </div>
            ) : runs.length === 0 ? (
              <div className="text-center pt-8">
                <History size={20} className="text-white/10 mx-auto mb-2" />
                <p className="text-[11px] text-white/25">No runs yet</p>
                <p className="text-[10px] text-white/15 mt-1">Run the workflow to see history</p>
              </div>
            ) : (
              runs.map((run) => <RunEntry key={run.id} run={run} />)
            )}
          </div>
        </>
      )}
    </div>
  );
}