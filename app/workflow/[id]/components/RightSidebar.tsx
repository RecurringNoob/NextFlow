"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronLeft,
  History,
  Clock4,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

interface NodeRunRecord {
  nodeId: string;
  nodeType: string;
  nodeLabel?: string;
  status: "PENDING" | "SUCCESS" | "FAILED" | "RUNNING" | "pending" | "success" | "failed" | "running";
  durationMs?: number;
  input?: string | number | null;
  output?: string | number | null;
  outputs?: { value?: unknown } | null;
  error?: string;
}

interface WorkflowRunRecord {
  id: string;
  createdAt: string;
  startedAt?: string;
  status: "SUCCESS" | "FAILED" | "PARTIAL" | "RUNNING" | "success" | "failed" | "partial" | "running";
  durationMs?: number;
  scope: "FULL" | "SELECTED" | "SINGLE" | "full" | "partial" | "single";
  nodeRuns?: NodeRunRecord[];
}

interface RightSidebarProps {
  workflowId: string;
  collapsed: boolean;
  onToggle: () => void;
}

// ── Status helpers ────────────────────────────────────────────────────────────

function normaliseStatus(s: string) {
  return s.toLowerCase();
}

function StatusIcon({ status, size = 12 }: { status: string; size?: number }) {
  const s = normaliseStatus(status);
  if (s === "success") return <CheckCircle2 size={size} className="text-emerald-400 shrink-0" />;
  if (s === "failed")  return <XCircle size={size} className="text-red-400 shrink-0" />;
  if (s === "running") return <Loader2 size={size} className="text-amber-400 shrink-0 animate-spin" />;
  return <AlertCircle size={size} className="text-amber-400 shrink-0" />;
}

function StatusPill({ status }: { status: string }) {
  const s = normaliseStatus(status);
  const map: Record<string, string> = {
    success: "bg-emerald-500/10 text-emerald-400 border-emerald-500/15",
    failed:  "bg-red-500/10 text-red-400 border-red-500/15",
    running: "bg-amber-500/10 text-amber-400 border-amber-500/15",
    partial: "bg-amber-500/10 text-amber-400 border-amber-500/15",
  };
  return (
    <span className={`inline-flex items-center px-1.5 py-px rounded-md text-[10px] font-medium border uppercase ${map[s] ?? map.partial}`}>
      {s}
    </span>
  );
}

function ScopePill({ scope }: { scope: string }) {
  return (
    <span className="inline-flex items-center px-1.5 py-px rounded-md text-[10px] font-medium bg-white/[0.04] text-white/30 border border-white/[0.06] uppercase">
      {scope.toLowerCase()}
    </span>
  );
}

function formatDuration(ms?: number) {
  if (ms == null || ms <= 0) return null;
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function safeDate(val: string | undefined | null): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

function formatRelativeTime(val: string | undefined | null) {
  const d = safeDate(val);
  if (!d) return "—";
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function formatTime(val: string | undefined | null) {
  const d = safeDate(val);
  if (!d) return "—";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

const NODE_COLORS: Record<string, string> = {
  TEXT:          "text-blue-400",
  INPUT:         "text-blue-400",
  UPLOAD_IMAGE:  "text-green-400",
  UPLOAD_VIDEO:  "text-orange-400",
  LLM:           "text-purple-400",
  CROP_IMAGE:    "text-yellow-400",
  EXTRACT_FRAME: "text-pink-400",
  OUTPUT:        "text-slate-400",
};

// ── Run entry ─────────────────────────────────────────────────────────────────

function RunEntry({ run }: { run: WorkflowRunRecord }) {
  const [expanded, setExpanded] = useState(false);

  // Use startedAt if createdAt is missing/invalid
  const timestamp = run.createdAt ?? run.startedAt;
  const duration = formatDuration(run.durationMs);
  const nodeCount = run.nodeRuns?.length ?? 0;

  return (
    <div className={`rounded-xl border overflow-hidden transition-all duration-150 ${
      expanded ? "border-white/[0.1] bg-white/[0.02]" : "border-white/[0.06] hover:border-white/[0.1] bg-transparent"
    }`}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left"
      >
        <div className="pt-px">
          <StatusIcon status={run.status} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap mb-1">
            <StatusPill status={run.status} />
            <ScopePill scope={run.scope} />
            {duration && (
              <span className="text-[10px] text-white/25 ml-auto shrink-0">{duration}</span>
            )}
          </div>

          <div className="flex items-center gap-1 text-[10px] text-white/25">
            <Clock4 size={9} className="shrink-0" />
            <span>{formatRelativeTime(timestamp)}</span>
            <span className="text-white/15">·</span>
            <span>{formatTime(timestamp)}</span>
            {nodeCount > 0 && (
              <>
                <span className="text-white/15">·</span>
                <span>{nodeCount} node{nodeCount !== 1 ? "s" : ""}</span>
              </>
            )}
          </div>
        </div>

        <div className="pt-0.5 shrink-0">
          {expanded ? <ChevronDown size={11} className="text-white/25" /> : <ChevronRight size={11} className="text-white/25" />}
        </div>
      </button>

      {expanded && run.nodeRuns && run.nodeRuns.length > 0 && (
        <div className="border-t border-white/[0.06] px-2.5 py-2 space-y-px">
          {run.nodeRuns.map((nr, i) => {
            const isLast = i === run.nodeRuns!.length - 1;
            const accentColor = NODE_COLORS[nr.nodeType] ?? "text-white/40";
            // Support both flat output and nested { value } shape
            const outputVal = nr.outputs?.value ?? nr.output;

            return (
              <div key={nr.nodeId} className="relative flex items-start gap-2 py-1.5 px-1">
                {!isLast && (
                  <div className="absolute left-[13px] top-[20px] bottom-0 w-px bg-white/[0.06]" />
                )}
                <div className="pt-px shrink-0">
                  <StatusIcon status={nr.status} size={11} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[11px] font-medium truncate ${accentColor}`}>
                      {nr.nodeType}
                    </span>
                    <span className="text-[10px] text-white/20 font-mono shrink-0">
                      {nr.nodeId.slice(0, 7)}
                    </span>
                    {nr.durationMs != null && (
                      <span className="text-[10px] text-white/20 ml-auto shrink-0">
                        {formatDuration(nr.durationMs)}
                      </span>
                    )}
                  </div>
                  {outputVal != null && (
                    <p className="text-[10px] text-white/35 mt-0.5 truncate">
                      → {String(outputVal).slice(0, 72)}
                    </p>
                  )}
                  {nr.error && (
                    <p className="text-[10px] text-red-400/60 mt-0.5 truncate">
                      ✕ {nr.error}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Main sidebar ──────────────────────────────────────────────────────────────

export default function RightSidebar({ workflowId, collapsed, onToggle }: RightSidebarProps) {
  const [runs, setRuns] = useState<WorkflowRunRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function fetchRuns(): Promise<WorkflowRunRecord[]> {
    try {
      const r = await fetch(`/api/workflows/${workflowId}/runs`);
      if (!r.ok) return [];
      const data = await r.json();
      const list: WorkflowRunRecord[] = Array.isArray(data) ? data : [];
      setRuns(list);
      return list;
    } catch {
      return [];
    }
  }

  function stopPolling() {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }

  function startPolling() {
    if (pollingRef.current) return;
    pollingRef.current = setInterval(async () => {
      const latest = await fetchRuns();
      const hasRunning = latest.some((r) => normaliseStatus(r.status) === "running");
      if (!hasRunning) stopPolling();
    }, 2000);
  }

  // Initial load + auto-poll if any run is in progress
  useEffect(() => {
    if (collapsed) { stopPolling(); return; }
    setLoading(true);
    fetchRuns()
      .then((data) => {
        const hasRunning = data.some((r) => normaliseStatus(r.status) === "running");
        if (hasRunning) startPolling();
      })
      .finally(() => setLoading(false));

    // Also start a short-lived poll on mount so newly triggered runs appear
    // even before the Canvas tells us a run started.
    const mountPoll = setInterval(async () => {
      const latest = await fetchRuns();
      const hasRunning = latest.some((r) => normaliseStatus(r.status) === "running");
      if (hasRunning) {
        startPolling();
        clearInterval(mountPoll);
      }
    }, 3000);

    // Stop mount poll after 15s regardless
    const mountTimeout = setTimeout(() => clearInterval(mountPoll), 15_000);

    return () => {
      clearInterval(mountPoll);
      clearTimeout(mountTimeout);
      stopPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflowId, collapsed]);

  function handleManualRefresh() {
    setLoading(true);
    fetchRuns()
      .then((data) => {
        const hasRunning = data.some((r) => normaliseStatus(r.status) === "running");
        if (hasRunning) startPolling();
        else stopPolling();
      })
      .finally(() => setLoading(false));
  }

  return (
    <div className={`relative flex flex-col border-l border-white/[0.06] bg-[#0f0f0f] shrink-0 transition-[width] duration-200 ease-in-out ${collapsed ? "w-12" : "w-60"}`}>
      {/* Toggle button */}
      <button
        onClick={onToggle}
        className="absolute -left-3 top-[18px] z-20 w-6 h-6 rounded-full bg-[#1c1c1c] border border-white/[0.1] flex items-center justify-center text-white/35 hover:text-white/70 hover:bg-[#252525] transition-all duration-150 shadow-md"
      >
        {collapsed ? <ChevronLeft size={10} /> : <ChevronRight size={10} />}
      </button>

      {collapsed ? (
        <div className="flex flex-col items-center pt-2.5">
          <button
            title="Run History"
            onClick={onToggle}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-white/35 hover:text-white/70 hover:bg-white/[0.05] transition-all duration-150"
          >
            <History size={14} />
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2 px-3 h-11 border-b border-white/[0.06] shrink-0">
            <History size={13} className="text-white/35" />
            <span className="text-xs font-semibold text-white/55 tracking-wide flex-1">
              Run History
            </span>
            <button
              onClick={handleManualRefresh}
              title="Refresh history"
              className={`w-6 h-6 rounded-md flex items-center justify-center text-white/25 hover:text-white/60 hover:bg-white/[0.05] transition-all duration-150 ${loading ? "animate-spin" : ""}`}
            >
              <RefreshCw size={11} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {loading && runs.length === 0 ? (
              <div className="flex items-center justify-center pt-10">
                <Loader2 size={15} className="text-white/15 animate-spin" />
              </div>
            ) : runs.length === 0 ? (
              <div className="flex flex-col items-center pt-10 gap-2">
                <div className="w-9 h-9 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                  <History size={16} className="text-white/15" />
                </div>
                <p className="text-[11px] text-white/22 text-center">No runs yet</p>
                <p className="text-[10px] text-white/15 text-center leading-relaxed px-4">
                  Run the workflow<br />to see history here
                </p>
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