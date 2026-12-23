import { create } from "zustand";
import { type Node, type Edge as RFEdge } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import { serializeGraph } from "@/lib/editor-state";
import type { ToolMode } from "@/app/workflow/[id]/components/BottomToolbar";

interface HistoryEntry {
  nodes: Node<NodeData>[];
  edges: RFEdge[];
}

interface WorkflowState {
  // ── Core RF state ──────────────────────────────────────────────────────────
  nodes: Node<NodeData>[];
  edges: RFEdge[];
  setNodes: (nodes: Node<NodeData>[] | ((prev: Node<NodeData>[]) => Node<NodeData>[])) => void;
  setEdges: (edges: RFEdge[] | ((prev: RFEdge[]) => RFEdge[])) => void;

  // ── Execution state ────────────────────────────────────────────────────────
  isRunning: boolean;
  setIsRunning: (v: boolean) => void;

  isSaving: boolean;
  setIsSaving: (v: boolean) => void;

  runningNodes: Set<string>;
  setRunningNodes: (s: Set<string>) => void;

  cycleNodes: Set<string>;
  setCycleNodes: (s: Set<string>) => void;

  /** Node IDs that completed with FAILED status in the last run. Cleared on next run start. */
  failedNodes: Set<string>;
  setFailedNodes: (s: Set<string>) => void;

  rejectedSourceId: string | null;
  setRejectedSourceId: (id: string | null) => void;

  flashEdgeId: string | null;
  setFlashEdgeId: (id: string | null) => void;

  // ── Tool mode ──────────────────────────────────────────────────────────────
  toolMode: ToolMode;
  setToolMode: (mode: ToolMode) => void;

  // ── History ────────────────────────────────────────────────────────────────
  history: HistoryEntry[];
  historyIndex: number;
  pushHistory: (nodes: Node<NodeData>[], edges: RFEdge[]) => void;
  /** Start a fresh history, e.g. when a different workflow is opened. */
  resetHistory: (nodes: Node<NodeData>[], edges: RFEdge[]) => void;
  undo: () => void;
  redo: () => void;
}

export const useWorkflowStore = create<WorkflowState>((set, get) => ({
  // ── Core RF state ──────────────────────────────────────────────────────────
  nodes: [],
  edges: [],

  setNodes: (nodesOrUpdater) =>
    set((state) => ({
      nodes:
        typeof nodesOrUpdater === "function"
          ? nodesOrUpdater(state.nodes)
          : nodesOrUpdater,
    })),

  setEdges: (edgesOrUpdater) =>
    set((state) => ({
      edges:
        typeof edgesOrUpdater === "function"
          ? edgesOrUpdater(state.edges)
          : edgesOrUpdater,
    })),

  // ── Execution state ────────────────────────────────────────────────────────
  isRunning: false,
  setIsRunning: (v) => set({ isRunning: v }),

  isSaving: false,
  setIsSaving: (v) => set({ isSaving: v }),

  runningNodes: new Set(),
  setRunningNodes: (s) => set({ runningNodes: s }),

  cycleNodes: new Set(),
  setCycleNodes: (s) => set({ cycleNodes: s }),

  failedNodes: new Set(),
  setFailedNodes: (s) => set({ failedNodes: s }),

  rejectedSourceId: null,
  setRejectedSourceId: (id) => set({ rejectedSourceId: id }),

  flashEdgeId: null,
  setFlashEdgeId: (id) => set({ flashEdgeId: id }),

  // ── Tool mode ──────────────────────────────────────────────────────────────
  toolMode: "pointer",
  setToolMode: (mode) => set({ toolMode: mode }),

  // ── History ────────────────────────────────────────────────────────────────
  history: [],
  historyIndex: -1,

  pushHistory: (nodes, edges) =>
    set((state) => {
      // Selection, run output and the like are not undo steps
      const current = state.history[state.historyIndex];
      const key = (n: Node<NodeData>[], e: RFEdge[]) => JSON.stringify(serializeGraph(n, e));
      if (current && key(current.nodes, current.edges) === key(nodes, edges)) return state;

      const slice = state.history.slice(0, state.historyIndex + 1);
      const next = [...slice, { nodes, edges }].slice(-50);
      return { history: next, historyIndex: next.length - 1 };
    }),

  resetHistory: (nodes, edges) => set({ history: [{ nodes, edges }], historyIndex: 0 }),

  undo: () => {
    const { history, historyIndex, setNodes, setEdges } = get();
    if (historyIndex <= 0) return;
    const entry = history[historyIndex - 1];
    setNodes(entry.nodes);
    setEdges(entry.edges);
    set({ historyIndex: historyIndex - 1 });
  },

  redo: () => {
    const { history, historyIndex, setNodes, setEdges } = get();
    if (historyIndex >= history.length - 1) return;
    const entry = history[historyIndex + 1];
    setNodes(entry.nodes);
    setEdges(entry.edges);
    set({ historyIndex: historyIndex + 1 });
  },
}));