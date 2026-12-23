"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser, SignOutButton } from "@clerk/nextjs";
import {
  Plus,
  Search,
  ChevronDown,
  LayoutGrid,
  List,
  Clock,
  SortAsc,
  MoreHorizontal,
  Trash2,
  Pencil,
  Download,
  Upload,
  Copy,
  Zap,
  Home,
  LogOut,
  X,
  FileDown,
  Check,
} from "lucide-react";
import { TEMPLATES } from "@/lib/templates";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Workflow {
  id: string;
  name: string;
  description?: string;
  updatedAt: string;
  createdAt: string;
  graph?: { nodes: unknown[]; edges: unknown[] };
}

type SortKey = "updatedAt" | "createdAt" | "name";
type ViewMode = "grid" | "list";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function nodeCountLabel(workflow: Workflow): string {
  const n = workflow.graph?.nodes?.length ?? 0;
  const e = workflow.graph?.edges?.length ?? 0;
  if (n === 0) return "Empty";
  return `${n} node${n !== 1 ? "s" : ""} · ${e} edge${e !== 1 ? "s" : ""}`;
}

// Mini preview: render coloured dots for node types
const NODE_COLORS: Record<string, string> = {
  TEXT: "#60a5fa",
  INPUT: "#60a5fa",
  LLM: "#a78bfa",
  UPLOAD_IMAGE: "#4ade80",
  UPLOAD_VIDEO: "#fb923c",
  CROP_IMAGE: "#facc15",
  EXTRACT_FRAME: "#f472b6",
  OUTPUT: "#9ca3af",
};

function WorkflowPreview({ workflow }: { workflow: Workflow }) {
  const nodes = (workflow.graph?.nodes ?? []) as Array<{ type: string }>;
  if (nodes.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-white/10 text-[10px] uppercase tracking-widest">Empty</div>
      </div>
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center gap-2 flex-wrap px-4">
      {nodes.slice(0, 8).map((n, i) => (
        <div
          key={i}
          className="w-2 h-2 rounded-full"
          style={{ background: NODE_COLORS[n.type] ?? "#9ca3af" }}
        />
      ))}
      {nodes.length > 8 && (
        <span className="text-white/20 text-[9px]">+{nodes.length - 8}</span>
      )}
    </div>
  );
}

// ─── Rename Modal ─────────────────────────────────────────────────────────────

function RenameModal({
  workflow,
  onClose,
  onSave,
}: {
  workflow: Workflow;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(workflow.name);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); inputRef.current?.select(); }, []);

  const handleSave = async () => {
    if (!name.trim() || name === workflow.name) { onClose(); return; }
    setSaving(true);
    await onSave(name.trim());
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-[#161616] border border-white/[0.08] rounded-2xl p-6 w-[360px] shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <span className="text-sm font-medium text-white/80">Rename workflow</span>
          <button onClick={onClose} className="text-white/30 hover:text-white/60 transition-colors">
            <X size={16} />
          </button>
        </div>
        <input
          ref={inputRef}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") onClose(); }}
          className="w-full bg-white/[0.05] border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm text-white/80 placeholder-white/20 outline-none focus:border-purple-500/50 transition-colors mb-4"
          placeholder="Workflow name"
          maxLength={100}
        />
        <div className="flex gap-2 justify-end">
          <button onClick={onClose} className="px-4 py-2 text-xs text-white/40 hover:text-white/60 transition-colors rounded-lg">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !name.trim()}
            className="px-4 py-2 text-xs bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white rounded-lg transition-colors"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Context Menu ─────────────────────────────────────────────────────────────

function ContextMenu({
  x, y, workflow, onClose, onRename, onDelete, onDuplicate, onExport,
}: {
  x: number; y: number; workflow: Workflow; onClose: () => void;
  onRename: () => void; onDelete: () => void; onDuplicate: () => void; onExport: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const items = [
    { icon: Pencil, label: "Rename", action: onRename },
    { icon: Copy, label: "Duplicate", action: onDuplicate },
    { icon: Download, label: "Export", action: onExport },
    { icon: Trash2, label: "Delete", action: onDelete, danger: true },
  ];

  return (
    <div
      ref={ref}
      style={{ top: y, left: x }}
      className="fixed z-50 bg-[#1a1a1a] border border-white/[0.08] rounded-xl py-1.5 shadow-2xl min-w-[160px]"
    >
      {items.map(({ icon: Icon, label, action, danger }) => (
        <button
          key={label}
          onClick={() => { action(); onClose(); }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors ${danger ? "text-red-400 hover:bg-red-500/10" : "text-white/60 hover:bg-white/[0.05] hover:text-white/80"
            }`}
        >
          <Icon size={13} />
          {label}
        </button>
      ))}
    </div>
  );
}

// ─── Workflow Card (Grid) ─────────────────────────────────────────────────────

function WorkflowCard({
  workflow, onOpen, onContextMenu,
}: {
  workflow: Workflow;
  onOpen: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  return (
    <div
      className="group relative bg-[#111] border border-white/[0.06] rounded-2xl overflow-hidden cursor-pointer hover:border-white/[0.14] transition-all duration-200"
      onClick={onOpen}
      onContextMenu={onContextMenu}
    >
      {/* Preview area */}
      <div className="relative h-[160px] bg-[#0d0d0d]">
        <WorkflowPreview workflow={workflow} />
        {/* Hover overlay */}
        <div className="absolute inset-0 bg-purple-500/0 group-hover:bg-purple-500/[0.03] transition-colors" />
        {/* More button */}
        <button
          onClick={(e) => { e.stopPropagation(); onContextMenu(e); }}
          className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-[#1a1a1a] border border-white/[0.06] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:border-white/[0.14]"
        >
          <MoreHorizontal size={13} className="text-white/50" />
        </button>
      </div>
      {/* Info */}
      <div className="px-4 py-3 border-t border-white/[0.04]">
        <p className="text-sm text-white/80 font-medium truncate">{workflow.name}</p>
        <div className="flex items-center justify-between mt-1">
          <span className="text-[10px] text-white/30">{nodeCountLabel(workflow)}</span>
          <span className="text-[10px] text-white/30">{relativeTime(workflow.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Workflow Row (List) ──────────────────────────────────────────────────────

function WorkflowRow({
  workflow, onOpen, onContextMenu,
}: {
  workflow: Workflow;
  onOpen: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  return (
    <div
      className="group flex items-center gap-4 px-4 py-3 rounded-xl border border-transparent hover:bg-white/[0.03] hover:border-white/[0.06] cursor-pointer transition-all"
      onClick={onOpen}
      onContextMenu={onContextMenu}
    >
      {/* Mini preview dot row */}
      <div className="w-10 h-10 rounded-xl bg-[#111] border border-white/[0.06] flex items-center justify-center shrink-0">
        <Zap size={14} className="text-purple-400/60" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-white/80 font-medium truncate">{workflow.name}</p>
        <p className="text-[10px] text-white/30 mt-0.5">{nodeCountLabel(workflow)}</p>
      </div>
      <span className="text-[11px] text-white/25 shrink-0">{relativeTime(workflow.updatedAt)}</span>
      <button
        onClick={(e) => { e.stopPropagation(); onContextMenu(e); }}
        className="w-7 h-7 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-white/[0.06] transition-all"
      >
        <MoreHorizontal size={13} className="text-white/40" />
      </button>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function DashboardPage() {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { user } = useUser();

  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("updatedAt");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; workflow: Workflow } | null>(null);
  const [renameTarget, setRenameTarget] = useState<Workflow | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [importRef] = useState(() => ({ current: null as HTMLInputElement | null }));
  const [toast, setToast] = useState<string | null>(null);

  const avatarInitial =
    user?.firstName?.[0]?.toUpperCase() ??
    user?.emailAddresses?.[0]?.emailAddress?.[0]?.toUpperCase() ??
    "?";

  // ── Load workflows ──────────────────────────────────────────────────────────
  useEffect(() => {
    fetchWorkflows();
  }, []);

  async function fetchWorkflows() {
    setLoading(true);
    try {
      const res = await fetch("/api/workflows");
      if (res.ok) {
        const data = await res.json();
        setWorkflows(data);
      }
    } finally {
      setLoading(false);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  // ── Create workflow ─────────────────────────────────────────────────────────
  async function createWorkflow(template?: (typeof TEMPLATES)[number]) {
    setCreating(true);
    try {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          template
            ? { name: template.name, description: template.description, graph: template.graph }
            : { name: "Untitled", graph: { nodes: [], edges: [] } }
        ),
      });
      if (res.ok) {
        const wf = await res.json();
        router.push(`/workflow/${wf.id}`);
      }
    } finally {
      setCreating(false);
    }
  }

  // ── Rename ──────────────────────────────────────────────────────────────────
  async function renameWorkflow(id: string, name: string) {
    await fetch(`/api/workflows/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setWorkflows((prev) => prev.map((w) => (w.id === id ? { ...w, name } : w)));
    showToast("Renamed");
  }

  // ── Delete ──────────────────────────────────────────────────────────────────
  async function deleteWorkflow(id: string) {
    await fetch(`/api/workflows/${id}`, { method: "DELETE" });
    setWorkflows((prev) => prev.filter((w) => w.id !== id));
    setDeleteConfirm(null);
    showToast("Deleted");
  }

  // ── Duplicate ───────────────────────────────────────────────────────────────
  async function duplicateWorkflow(workflow: Workflow) {
    const res = await fetch("/api/workflows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `${workflow.name} (copy)`,
        graph: workflow.graph ?? { nodes: [], edges: [] },
      }),
    });
    if (res.ok) {
      const wf = await res.json();
      setWorkflows((prev) => [wf, ...prev]);
      showToast("Duplicated");
    }
  }

  // ── Export ──────────────────────────────────────────────────────────────────
  async function exportWorkflow(id: string) {
    const res = await fetch(`/api/workflows/${id}/export`);
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.headers.get("content-disposition")?.match(/filename="(.+)"/)?.[1] ?? "workflow.json";
      a.click();
      URL.revokeObjectURL(url);
      showToast("Exported");
    }
  }

  // ── Import ──────────────────────────────────────────────────────────────────
  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await fetch("/api/workflows/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });
      if (res.ok) {
        const wf = await res.json();
        setWorkflows((prev) => [wf, ...prev]);
        showToast("Imported");
      } else {
        showToast("Import failed");
      }
    } catch {
      showToast("Invalid file");
    }
    e.target.value = "";
  }

  // ── Filter + sort ───────────────────────────────────────────────────────────
  const filtered = workflows
    .filter((w) => w.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name);
      return new Date(b[sortKey]).getTime() - new Date(a[sortKey]).getTime();
    });

  // ── Context menu helpers ────────────────────────────────────────────────────
  function openContextMenu(e: React.MouseEvent, workflow: Workflow) {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.clientX, y: e.clientY, workflow });
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex">
      {/* ── Sidebar ───────────────────────────────────────────────────────── */}
      <aside className="w-14 flex flex-col items-center py-4 gap-3 border-r border-white/[0.06] shrink-0">
        {/* Logo */}
        <div className="w-8 h-8 rounded-lg bg-purple-600 flex items-center justify-center text-xs font-bold text-white mb-2">
          N
        </div>
        <button className="w-9 h-9 rounded-xl bg-white/[0.06] flex items-center justify-center text-white/60">
          <Home size={16} />
        </button>
        <div className="flex-1" />
        {/* Avatar */}
        <div className="w-8 h-8 rounded-full bg-purple-700 flex items-center justify-center text-xs font-semibold text-white">
          {avatarInitial}
        </div>
      </aside>

      {/* ── Main ──────────────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-auto">
        {/* Hero banner */}
        <div className="relative h-[280px] overflow-hidden border-b border-white/[0.06]">
          {/* Subtle animated background */}
          <div className="absolute inset-0 bg-gradient-to-br from-purple-950/30 via-transparent to-transparent" />
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: `radial-gradient(circle at 30% 50%, rgba(139,92,246,0.3) 0%, transparent 60%)`,
            }}
          />
          {/* Mini floating nodes decoration */}
          <div className="absolute right-12 top-8 opacity-30 pointer-events-none select-none">
            <svg width="320" height="220" viewBox="0 0 320 220">
              <rect x="0" y="40" width="100" height="56" rx="10" fill="#161616" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <text x="12" y="62" fill="#60a5fa" fontSize="9" fontFamily="monospace">TEXT</text>
              <text x="12" y="80" fill="rgba(255,255,255,0.5)" fontSize="10">Hello world</text>
              <circle cx="100" cy="68" r="5" fill="#60a5fa" />

              <rect x="140" y="0" width="110" height="80" rx="10" fill="#161616" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <text x="152" y="20" fill="#a78bfa" fontSize="9" fontFamily="monospace">LLM</text>
              <text x="152" y="38" fill="rgba(255,255,255,0.4)" fontSize="9">gemini-flash</text>
              <text x="152" y="54" fill="rgba(255,255,255,0.25)" fontSize="8">Summarize →</text>
              <circle cx="140" cy="24" r="4" fill="#a78bfa" />
              <circle cx="250" cy="40" r="5" fill="#a78bfa" />

              <rect x="140" y="110" width="100" height="52" rx="10" fill="#161616" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <text x="152" y="130" fill="#4ade80" fontSize="9" fontFamily="monospace">IMAGE</text>
              <text x="152" y="148" fill="rgba(255,255,255,0.4)" fontSize="9">photo.jpg</text>
              <circle cx="240" cy="136" r="4" fill="#4ade80" />

              <rect x="270" y="30" width="50" height="36" rx="8" fill="#161616" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <text x="279" y="53" fill="rgba(255,255,255,0.3)" fontSize="9">Output</text>

              <line x1="100" y1="68" x2="140" y2="40" stroke="#8b5cf6" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.6" />
              <line x1="240" y1="136" x2="140" y2="68" stroke="#8b5cf6" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.4" />
              <line x1="250" y1="40" x2="270" y2="48" stroke="#8b5cf6" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.6" />
            </svg>
          </div>

          <div className="relative z-10 px-8 pt-12">
            <div className="flex items-center gap-2 mb-3">
              <Zap size={14} className="text-purple-400" />
              <span className="text-[11px] text-purple-400 uppercase tracking-widest font-medium">NextFlow</span>
            </div>
            <h1 className="text-3xl font-semibold text-white/90 mb-2">Your Workflows</h1>
            <p className="text-sm text-white/40 mb-6">Build, connect, and run AI pipelines visually.</p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => createWorkflow()}
                disabled={creating}
                className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-sm font-medium rounded-xl transition-colors"
              >
                {creating ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Plus size={15} />
                )}
                New Workflow
              </button>
              {TEMPLATES.map((t) => (
                <button
                  key={t.name}
                  onClick={() => createWorkflow(t)}
                  disabled={creating}
                  title={t.description}
                  className="px-4 py-2.5 bg-white/[0.06] hover:bg-white/[0.09] border border-white/[0.06] text-white/60 hover:text-white/80 disabled:opacity-50 text-sm rounded-xl transition-colors"
                >
                  {t.name}
                </button>
              ))}
              <label className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.06] hover:bg-white/[0.09] border border-white/[0.06] text-white/60 hover:text-white/80 text-sm rounded-xl transition-colors cursor-pointer">
                <Upload size={14} />
                Import
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleImport}
                  ref={(el) => { importRef.current = el; }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-8 py-4 border-b border-white/[0.04]">
          {/* Search */}
          <div className="relative flex-1 max-w-[340px]">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/25" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workflows…"
              className="w-full pl-9 pr-3 py-2 bg-white/[0.04] border border-white/[0.06] rounded-xl text-sm text-white/70 placeholder-white/20 outline-none focus:border-purple-500/40 transition-colors"
            />
          </div>

          <div className="flex-1" />

          {/* Sort */}
          <div className="relative group">
            <button className="flex items-center gap-1.5 px-3 py-2 bg-white/[0.04] border border-white/[0.06] rounded-xl text-xs text-white/50 hover:text-white/70 transition-colors">
              <SortAsc size={13} />
              {sortKey === "updatedAt" ? "Last edited" : sortKey === "createdAt" ? "Created" : "Name"}
              <ChevronDown size={11} />
            </button>
            <div className="absolute right-0 top-full mt-1.5 bg-[#1a1a1a] border border-white/[0.08] rounded-xl py-1 z-20 min-w-[140px] hidden group-focus-within:block group-hover:block">
              {(["updatedAt", "createdAt", "name"] as SortKey[]).map((k) => (
                <button
                  key={k}
                  onClick={() => setSortKey(k)}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-xs transition-colors ${sortKey === k ? "text-purple-400" : "text-white/50 hover:text-white/70 hover:bg-white/[0.04]"
                    }`}
                >
                  {k === "updatedAt" ? "Last edited" : k === "createdAt" ? "Created" : "Name"}
                  {sortKey === k && <Check size={11} />}
                </button>
              ))}
            </div>
          </div>

          {/* View toggle */}
          <div className="flex items-center bg-white/[0.04] border border-white/[0.06] rounded-xl p-0.5">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === "grid" ? "bg-white/[0.08] text-white/70" : "text-white/30 hover:text-white/50"}`}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === "list" ? "bg-white/[0.08] text-white/70" : "text-white/30 hover:text-white/50"}`}
            >
              <List size={14} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-8 py-6">
          {loading ? (
            <div className="flex items-center justify-center py-24">
              <div className="w-6 h-6 border-2 border-purple-500/30 border-t-purple-500 rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              {search ? (
                <>
                  <div className="text-white/20 text-4xl">⌕</div>
                  <p className="text-sm text-white/30">No workflows match "{search}"</p>
                  <button onClick={() => setSearch("")} className="text-xs text-purple-400 hover:text-purple-300 transition-colors">
                    Clear search
                  </button>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                    <Zap size={24} className="text-purple-400/40" />
                  </div>
                  <p className="text-sm text-white/30">No workflows yet</p>
                  <button
                    onClick={() => createWorkflow()}
                    className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs rounded-xl transition-colors"
                  >
                    <Plus size={13} />
                    Create your first workflow
                  </button>
                </>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
              {/* New workflow card */}
              <button
                onClick={() => createWorkflow()}
                disabled={creating}
                className="group h-[220px] bg-[#0d0d0d] border border-dashed border-white/[0.08] hover:border-purple-500/40 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all hover:bg-purple-500/[0.03]"
              >
                <div className="w-10 h-10 rounded-xl bg-white/[0.04] group-hover:bg-purple-500/10 border border-white/[0.06] group-hover:border-purple-500/30 flex items-center justify-center transition-all">
                  {creating ? (
                    <div className="w-4 h-4 border-2 border-purple-400/30 border-t-purple-400 rounded-full animate-spin" />
                  ) : (
                    <Plus size={16} className="text-white/30 group-hover:text-purple-400 transition-colors" />
                  )}
                </div>
                <span className="text-xs text-white/25 group-hover:text-white/50 transition-colors font-medium">New Workflow</span>
              </button>

              {filtered.map((wf) => (
                <WorkflowCard
                  key={wf.id}
                  workflow={wf}
                  onOpen={() => router.push(`/workflow/${wf.id}`)}
                  onContextMenu={(e) => openContextMenu(e, wf)}
                />
              ))}
            </div>
          ) : (
            <div className="max-w-3xl">
              {/* Header row */}
              <div className="flex items-center gap-4 px-4 pb-2 text-[10px] text-white/25 uppercase tracking-wider">
                <div className="w-10 shrink-0" />
                <div className="flex-1">Name</div>
                <div className="w-24 text-right">Last edited</div>
                <div className="w-7" />
              </div>
              <div className="flex flex-col gap-0.5">
                {filtered.map((wf) => (
                  <WorkflowRow
                    key={wf.id}
                    workflow={wf}
                    onOpen={() => router.push(`/workflow/${wf.id}`)}
                    onContextMenu={(e) => openContextMenu(e, wf)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Context Menu ──────────────────────────────────────────────────── */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          workflow={contextMenu.workflow}
          onClose={() => setContextMenu(null)}
          onRename={() => setRenameTarget(contextMenu.workflow)}
          onDelete={() => setDeleteConfirm(contextMenu.workflow.id)}
          onDuplicate={() => duplicateWorkflow(contextMenu.workflow)}
          onExport={() => exportWorkflow(contextMenu.workflow.id)}
        />
      )}

      {/* ── Rename Modal ──────────────────────────────────────────────────── */}
      {renameTarget && (
        <RenameModal
          workflow={renameTarget}
          onClose={() => setRenameTarget(null)}
          onSave={(name) => renameWorkflow(renameTarget.id, name)}
        />
      )}

      {/* ── Delete Confirm ────────────────────────────────────────────────── */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-[#161616] border border-white/[0.08] rounded-2xl p-6 w-[320px] shadow-2xl">
            <p className="text-sm font-medium text-white/80 mb-2">Delete workflow?</p>
            <p className="text-xs text-white/40 mb-5">This action cannot be undone.</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 text-xs text-white/40 hover:text-white/60 transition-colors rounded-lg">
                Cancel
              </button>
              <button onClick={() => deleteWorkflow(deleteConfirm)} className="px-4 py-2 text-xs bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ────────────────────────────────────────────────────────── */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2.5 bg-[#1a1a1a] border border-white/[0.08] rounded-xl shadow-2xl text-xs text-white/70 z-50 animate-fade-in">
          <Check size={12} className="text-green-400" />
          {toast}
        </div>
      )}

      <style jsx global>{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateX(-50%) translateY(8px); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
        .animate-fade-in { animation: fade-in 0.2s ease-out; }
      `}</style>
    </div>
  );
}