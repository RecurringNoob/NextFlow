"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  forwardRef,
} from "react";
import ReactFlow, {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge as RFEdge,
  type Connection,
  type NodeTypes,
  ReactFlowProvider,
  useReactFlow,
  MarkerType,
  SelectionMode,
} from "reactflow";
import "reactflow/dist/style.css";

import type { WorkflowGraph } from "@/lib/types/workflow";
import type { BaseNode, Edge as GraphEdge } from "@/lib/types/node";
import type { NodeData } from "@/lib/types/ui";

import TextNode from "./nodes/TextNode";
import LLMNode from "./nodes/LLMNode";
import UploadImageNode from "./nodes/UploadImageNode";
import UploadVideoNode from "./nodes/UploadVideoNode";
import CropImageNode from "./nodes/CropImageNode";
import ExtractFrameNode from "./nodes/ExtractFrameNode";
import InputNode from "./nodes/InputNode";
import OutputNode from "./nodes/OutputNode";

import { wouldCreateCycle } from "@/lib/execution/would-create-cycle";
import BottomToolbar, { type ToolMode } from "./BottomToolbar";
import { useWorkflowStore } from "@/lib/store/useWorkflowStore";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CanvasHandle {
  addNode: (type: string, position?: { x: number; y: number }) => void;
}

// ── Node type registry ────────────────────────────────────────────────────────

const nodeTypes: NodeTypes = {
  INPUT: InputNode,
  OUTPUT: OutputNode,
  LLM: LLMNode,
  TEXT: TextNode,
  UPLOAD_IMAGE: UploadImageNode,
  UPLOAD_VIDEO: UploadVideoNode,
  CROP_IMAGE: CropImageNode,
  EXTRACT_FRAME: ExtractFrameNode,
};

const defaultEdgeOptions = {
  style: {
    stroke: "#8b5cf6",
    strokeWidth: 1.8,
    filter: "drop-shadow(0 0 6px rgba(139,92,246,0.4))",
  },
  markerEnd: { type: MarkerType.ArrowClosed, color: "#8b5cf6" },
  animated: true,
};

// ── Handle type registry ──────────────────────────────────────────────────────

type HandleDataType = "text" | "image" | "video" | "number" | "any";

const HANDLE_TYPES: Record<string, HandleDataType> = {
  "TEXT:output": "text",
  "INPUT:output": "text",
  "UPLOAD_IMAGE:output": "image",
  "UPLOAD_VIDEO:output": "video",
  "CROP_IMAGE:output": "image",
  "EXTRACT_FRAME:output": "image",
  "LLM:output": "text",
  "LLM:system_prompt": "text",
  "LLM:user_message": "text",
  "LLM:images": "image",
  "CROP_IMAGE:image_url": "image",
  "CROP_IMAGE:x_percent": "number",
  "CROP_IMAGE:y_percent": "number",
  "CROP_IMAGE:width_percent": "number",
  "CROP_IMAGE:height_percent": "number",
  "EXTRACT_FRAME:video_url": "video",
  "EXTRACT_FRAME:timestamp": "number",
  "OUTPUT:input": "any",
};

function typesCompatible(src: HandleDataType, tgt: HandleDataType): boolean {
  if (src === "any" || tgt === "any") return true;
  if (tgt === "number" && src === "text") return true;
  return src === tgt;
}

// ── Tool mode → ReactFlow props ───────────────────────────────────────────────

interface RFModeProps {
  panOnDrag: number[] | false;
  selectionOnDrag: boolean;
  nodesDraggable: boolean;
  nodesConnectable: boolean;
  elementsSelectable: boolean;
  selectionMode: SelectionMode;
  panOnScroll: boolean;
}

function getReactFlowProps(mode: ToolMode): RFModeProps {
  switch (mode) {
    case "grab":
      return {
        panOnDrag: [1],
        selectionOnDrag: false,
        nodesDraggable: true,
        nodesConnectable: true,
        elementsSelectable: false,
        selectionMode: SelectionMode.Partial,
        panOnScroll: false,
      };
    case "magic":
      return {
        panOnDrag: false,
        selectionOnDrag: true,
        nodesDraggable: true,
        nodesConnectable: true,
        elementsSelectable: true,
        selectionMode: SelectionMode.Partial,
        panOnScroll: true,
      };
    case "scissors":
      return {
        panOnDrag: false,
        selectionOnDrag: false,
        nodesDraggable: false,
        nodesConnectable: false,
        elementsSelectable: false,
        selectionMode: SelectionMode.Partial,
        panOnScroll: true,
      };
    case "copy":
    case "pointer":
    default:
      return {
        panOnDrag: false,
        selectionOnDrag: false,
        nodesDraggable: true,
        nodesConnectable: true,
        elementsSelectable: true,
        selectionMode: SelectionMode.Partial,
        panOnScroll: true,
      };
  }
}

function getCursor(mode: ToolMode): string {
  switch (mode) {
    case "grab":     return "grab";
    case "scissors": return "crosshair";
    case "magic":    return "cell";
    case "copy":     return "copy";
    default:         return "default";
  }
}

// ── Cycle detection ───────────────────────────────────────────────────────────

function detectCycle(nodes: Node<NodeData>[], edges: RFEdge[]): string[] {
  const inDegree: Record<string, number> = {};
  const adj: Record<string, string[]> = {};
  nodes.forEach((n) => { inDegree[n.id] = 0; adj[n.id] = []; });
  edges.forEach((e) => { adj[e.source].push(e.target); inDegree[e.target]++; });
  const queue = nodes.filter((n) => inDegree[n.id] === 0).map((n) => n.id);
  const visited = new Set<string>();
  while (queue.length) {
    const cur = queue.shift()!;
    visited.add(cur);
    for (const nb of adj[cur]) {
      if (--inDegree[nb] === 0) queue.push(nb);
    }
  }
  return nodes.filter((n) => !visited.has(n.id)).map((n) => n.id);
}

// ── Canvas inner ──────────────────────────────────────────────────────────────

interface CanvasInnerProps {
  workflowId: string;
  imperativeRef: React.Ref<CanvasHandle>;
}

function CanvasInner({ workflowId, imperativeRef }: CanvasInnerProps) {
  const {
    nodes, setNodes,
    edges, setEdges,
    isRunning, setIsRunning,
    isSaving, setIsSaving,
    runningNodes, setRunningNodes,
    cycleNodes, setCycleNodes,
    failedNodes, setFailedNodes,
    rejectedSourceId, setRejectedSourceId,
    flashEdgeId, setFlashEdgeId,
    toolMode, setToolMode,
    history, historyIndex,
    pushHistory,
  } = useWorkflowStore();

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<NodeData>(nodes);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<RFEdge>(edges);

  // Sync RF state → Zustand store
  useEffect(() => { setNodes(rfNodes); }, [rfNodes, setNodes]);
  useEffect(() => { setEdges(rfEdges); }, [rfEdges, setEdges]);

  const isLoadingRef = useRef(true);
  const isUndoRedo = useRef(false);
  // True only after this workflow loaded successfully, so a failed load
  // can never overwrite the saved graph with an empty canvas.
  const hasLoadedRef = useRef(false);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [saveError, setSaveError] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingHistoryRef = useRef<{ nodes: Node<NodeData>[]; edges: RFEdge[] } | null>(null);

  // Flush pending history after state commits
  useEffect(() => {
    if (isLoadingRef.current) return;
    if (pendingHistoryRef.current) {
      pushHistory(pendingHistoryRef.current.nodes, pendingHistoryRef.current.edges);
      pendingHistoryRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rfNodes, rfEdges]);

  // Detect undo/redo by watching historyIndex
  const prevHistoryIndex = useRef(historyIndex);
  useEffect(() => {
    if (historyIndex !== prevHistoryIndex.current) {
      prevHistoryIndex.current = historyIndex;
      setRfNodes(nodes.map((n) => ({ ...n, data: { ...n.data, onChange: handleNodeChange } })));
      setRfEdges(edges);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyIndex]);

  const { screenToFlowPosition, getNodes } = useReactFlow();

  useImperativeHandle(imperativeRef, () => ({
    addNode: (type: string, position?: { x: number; y: number }) => {
      addNode(type, position);
    },
  }));

  const handleNodeChange = useCallback(
    (id: string, newConfig: Record<string, unknown>) => {
      setRfNodes((nds) =>
        nds.map((node) =>
          node.id === id
            ? { ...node, data: { ...node.data, config: newConfig } }
            : node
        )
      );
    },
    [setRfNodes]
  );

  // ── Load ────────────────────────────────────────────────────────────────

  useEffect(() => {
    async function load() {
      isLoadingRef.current = true;
      hasLoadedRef.current = false;
      try {
        const res = await fetch(`/api/workflows/${workflowId}`);
        if (!res.ok) {
          setSaveError("Could not load this workflow. Reload the page.");
          return;
        }
        const data: { graph: WorkflowGraph } = await res.json();
        if (!data?.graph) return;

        const loadedNodes: Node<NodeData>[] = data.graph.nodes.map((n: BaseNode) => ({
          id: n.id,
          type: n.type,
          position: (n.config?.position as { x: number; y: number }) ?? {
            x: Math.random() * 400,
            y: Math.random() * 300,
          },
          data: { ...n, onChange: handleNodeChange },
        }));

        const loadedEdges: RFEdge[] = data.graph.edges.map((e: GraphEdge) => ({
          id: e.id,
          source: e.source,
          sourceHandle: e.sourceHandle ?? null,
          target: e.target,
          targetHandle: e.targetHandle ?? null,
          ...defaultEdgeOptions,
        }));

        useWorkflowStore.getState().pushHistory(loadedNodes, loadedEdges);
        prevHistoryIndex.current = useWorkflowStore.getState().historyIndex;

        setRfNodes(loadedNodes);
        setRfEdges(loadedEdges);
        hasLoadedRef.current = true;
      } catch (err) {
        console.error("Workflow load failed:", err);
        setSaveError("Could not load this workflow. Reload the page.");
      } finally {
        setTimeout(() => { isLoadingRef.current = false; }, 100);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflowId]);

  // ── History helpers ─────────────────────────────────────────────────────

  function undo() {
    if (historyIndex <= 0) return;
    isUndoRedo.current = true;
    useWorkflowStore.getState().undo();
    setTimeout(() => { isUndoRedo.current = false; }, 50);
  }

  function redo() {
    if (historyIndex >= history.length - 1) return;
    isUndoRedo.current = true;
    useWorkflowStore.getState().redo();
    setTimeout(() => { isUndoRedo.current = false; }, 50);
  }

  // ── Duplicate ───────────────────────────────────────────────────────────

  const duplicateSelected = useCallback(() => {
    const selected = getNodes().filter((n) => n.selected);
    if (selected.length === 0) return;
    const OFFSET = 24;
    const copies: Node<NodeData>[] = selected.map((n) => {
      const id = crypto.randomUUID();
      return {
        ...n,
        id,
        selected: false,
        position: { x: n.position.x + OFFSET, y: n.position.y + OFFSET },
        data: { ...n.data, id, onChange: handleNodeChange },
      };
    });
    setRfNodes((prev) => {
      const next = [...prev.map((n) => ({ ...n, selected: false })), ...copies];
      pendingHistoryRef.current = { nodes: next, edges: rfEdges };
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getNodes, rfEdges, handleNodeChange]);

  // ── Keyboard shortcuts ──────────────────────────────────────────────────

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.metaKey || e.ctrlKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.key.toLowerCase()) {
        case "v": setToolMode("pointer"); break;
        case "h": setToolMode("grab"); break;
        case "c": setToolMode("scissors"); break;
        case "m": setToolMode("magic"); break;
        case "d":
          if (toolMode === "copy") { e.preventDefault(); duplicateSelected(); }
          else setToolMode("copy");
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolMode, duplicateSelected]);

  // ── Auto-save ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (!hasLoadedRef.current || isUndoRedo.current || isLoadingRef.current) return;
    const t = setTimeout(() => {
      const graph = {
        nodes: rfNodes.map((n) => ({
          id: n.id,
          type: n.data.type,
          label: n.data.label,
          config: { ...n.data.config, position: n.position },
        })),
        edges: rfEdges.map((e) => ({
          id: e.id,
          source: e.source,
          sourceHandle: e.sourceHandle ?? null,
          target: e.target,
          targetHandle: e.targetHandle ?? null,
        })),
      };
      // Queue saves so an older request cannot land after a newer one.
      saveQueueRef.current = saveQueueRef.current.then(async () => {
        try {
          setIsSaving(true);
          const res = await fetch(`/api/workflows/${workflowId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ graph }),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          setSaveError(null);
        } catch (err) {
          console.error("Autosave failed:", err);
          setSaveError("Changes not saved. Edit again to retry.");
        } finally {
          setIsSaving(false);
        }
      });
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rfNodes, rfEdges, workflowId]);

  // ── Polling ─────────────────────────────────────────────────────────────

  function mergeOutputs(outputs: Record<string, unknown>) {
    setRfNodes((nds) =>
      nds.map((n) => {
        const raw = outputs[n.id];
        if (raw === undefined) return n;
        const outputVal =
          raw !== null && typeof raw === "object" && "value" in (raw as object)
            ? (raw as { value: unknown }).value
            : raw;
        const safeOutput =
          outputVal === null || typeof outputVal === "string" || typeof outputVal === "number"
            ? outputVal
            : typeof outputVal === "object"
              ? JSON.stringify(outputVal)
              : String(outputVal);
        return { ...n, data: { ...n.data, output: safeOutput } };
      })
    );
  }

  function setRunInfo(info: Record<string, string>) {
    setRfNodes((nds) =>
      nds.map((n) => ({ ...n, data: { ...n.data, runInfo: info[n.id] } }))
    );
  }

  function stopPolling() {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }

  // Poll until the run finishes, updating each node as its status changes
  async function pollRunStatus(runId: string) {
    stopPolling();
    let inFlight = false;
    let errors = 0;

    const finish = () => {
      stopPolling();
      setIsRunning(false);
      setRunningNodes(new Set());
    };

    pollingRef.current = setInterval(async () => {
      if (inFlight) return; // never let an older response overwrite a newer one
      inFlight = true;
      try {
        const res = await fetch(`/api/runs/${runId}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const run = await res.json();
        errors = 0;

        const outputs: Record<string, unknown> = {};
        const info: Record<string, string> = {};
        const running = new Set<string>();
        const failed = new Set<string>();

        for (const nr of run.nodeRuns ?? []) {
          if (nr.outputs?.value !== undefined) outputs[nr.nodeId] = nr.outputs;
          if (nr.status === "PENDING") info[nr.nodeId] = "waiting";
          else if (nr.status === "RUNNING") {
            info[nr.nodeId] = "running";
            running.add(nr.nodeId);
          } else if (nr.status === "FAILED") {
            info[nr.nodeId] = "failed";
            failed.add(nr.nodeId);
          } else if (nr.cachedOutput) info[nr.nodeId] = "cached, not re-run";
          else if (nr.tokensUsed) {
            const seconds = nr.durationMs ? ` · ${(nr.durationMs / 1000).toFixed(1)}s` : "";
            info[nr.nodeId] = `${nr.tokensUsed.toLocaleString()} tokens${seconds}`;
          } else info[nr.nodeId] = "done";
        }

        mergeOutputs(outputs);
        setRunInfo(info);
        setRunningNodes(running);
        setFailedNodes(failed);

        if (["SUCCESS", "FAILED", "PARTIAL"].includes(run.status)) finish();
      } catch (err) {
        // Tolerate brief network errors
        if (++errors >= 5) {
          console.error("Polling failed:", err);
          finish();
          window.alert("Lost contact with the run. Check run history.");
        }
      } finally {
        inFlight = false;
      }
    }, 1000);
  }

  useEffect(() => () => stopPolling(), []);

  // ── Add node ────────────────────────────────────────────────────────────

  function addNode(type: string, position?: { x: number; y: number }) {
    const id = crypto.randomUUID();
    const pos = position ?? { x: 200 + Math.random() * 200, y: 150 + Math.random() * 200 };
    const newNode: Node<NodeData> = {
      id,
      type,
      position: pos,
      data: { id, type: type as never, label: type, config: {}, onChange: handleNodeChange },
    };
    setRfNodes((prev) => {
      const next = [...prev, newNode];
      pendingHistoryRef.current = { nodes: next, edges: rfEdges };
      return next;
    });
  }

  // ── Scissors: cut edge ──────────────────────────────────────────────────

  const onEdgeClick = useCallback(
    (_evt: React.MouseEvent, edge: RFEdge) => {
      if (toolMode !== "scissors") return;
      setRfEdges((prev) => {
        const next = prev.filter((e) => e.id !== edge.id);
        pendingHistoryRef.current = { nodes: rfNodes, edges: next };
        return next;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [toolMode, rfNodes]
  );

  // ── Drag-drop from sidebar ──────────────────────────────────────────────

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData("nodeType");
      if (!type) return;
      addNode(type, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [screenToFlowPosition, rfNodes, rfEdges]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  // ── Double-click canvas → TEXT node ────────────────────────────────────

  const onPaneDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (toolMode === "grab" || toolMode === "scissors") return;
      addNode("TEXT", screenToFlowPosition({ x: e.clientX, y: e.clientY }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [screenToFlowPosition, rfNodes, rfEdges, toolMode]
  );

  // ── Type-safe onConnect ─────────────────────────────────────────────────

  const onConnect = useCallback(
    (params: Connection) => {
      const sourceNode = rfNodes.find((n) => n.id === params.source);
      const targetNode = rfNodes.find((n) => n.id === params.target);
      if (!sourceNode || !targetNode) return;

      const srcKey = `${sourceNode.data.type}:${params.sourceHandle ?? "output"}`;
      const tgtKey = `${targetNode.data.type}:${params.targetHandle ?? "input"}`;

      const srcDataType = HANDLE_TYPES[srcKey];
      const tgtDataType = HANDLE_TYPES[tgtKey];

      if (srcDataType && tgtDataType && !typesCompatible(srcDataType, tgtDataType)) {
        setRejectedSourceId(params.source!);
        setTimeout(() => setRejectedSourceId(null), 1500);
        return;
      }

      if (wouldCreateCycle(rfEdges, params.source!, params.target!)) {
        setRejectedSourceId(params.source!);
        setTimeout(() => setRejectedSourceId(null), 1500);
        return;
      }

      const newEdgeId = crypto.randomUUID();
      const newEdge = { ...params, id: newEdgeId, ...defaultEdgeOptions };
      setRfEdges((prev) => {
        const next = addEdge(newEdge, prev);
        pendingHistoryRef.current = { nodes: rfNodes, edges: next };
        return next;
      });
      setFlashEdgeId(newEdgeId);
      setTimeout(() => setFlashEdgeId(null), 300);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rfNodes, rfEdges]
  );

  // ── Run workflow ────────────────────────────────────────────────────────

  async function runWorkflow(nodeIds?: string[]) {
    const cycle = detectCycle(rfNodes, rfEdges);
    if (cycle.length > 0) {
      setCycleNodes(new Set(cycle));
      setTimeout(() => setCycleNodes(new Set()), 3000);
      return;
    }
    setCycleNodes(new Set());
    setFailedNodes(new Set());

    try {
      setIsRunning(true);
      setRunInfo({});

      const res = await fetch(`/api/workflows/${workflowId}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nodeIds && nodeIds.length > 0 ? { nodeIds } : {}),
      });

      let data: { runId?: string; error?: string } = {};
      try { data = await res.json(); } catch { throw new Error(`Server error (${res.status})`); }
      if (!res.ok) throw new Error(data.error ?? "Run failed");

      await pollRunStatus(data.runId!);
    } catch (err) {
      console.error("Run failed:", err);
      window.alert(err instanceof Error ? err.message : "Run failed");
      setIsRunning(false);
      setRunningNodes(new Set());
    }
  }

  // ── Derived values ──────────────────────────────────────────────────────

  const selectedNodeIds = rfNodes.filter((n) => n.selected).map((n) => n.id);

  const displayNodes = rfNodes.map((n) => {
    const connectedHandles = rfEdges
      .filter((e) => e.target === n.id)
      .map((e) => e.targetHandle)
      .filter(Boolean) as string[];

    let className = "";
    if (runningNodes.has(n.id))      className = "running-node";
    else if (cycleNodes.has(n.id))   className = "cycle-node";
    else if (rejectedSourceId === n.id) className = "rejected-node";
    else if (failedNodes.has(n.id))  className = "failed-node";

    return { ...n, className, data: { ...n.data, connectedHandles } };
  });

  const displayEdges = rfEdges.map((e) => {
    const isHighlighted = runningNodes.has(e.source);
    const isFlash = e.id === flashEdgeId;
    const isFailedSource = failedNodes.has(e.source) && !isHighlighted;
    return {
      ...e,
      className: `${toolMode === "scissors" ? "scissors-edge" : ""} ${isFlash ? "edge-flash" : ""}`,
      style: isHighlighted
        ? { ...e.style, stroke: "#a78bfa", strokeWidth: 2.5, filter: "drop-shadow(0 0 12px rgba(167,139,250,0.6))" }
        : isFailedSource
          ? { ...e.style, stroke: "#ef4444", strokeWidth: 1.8, filter: "drop-shadow(0 0 6px rgba(239,68,68,0.4))" }
          : e.style,
    };
  });

  const rfProps = getReactFlowProps(toolMode);

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div
      className="h-full w-full relative"
      onDrop={onDrop}
      onDragOver={onDragOver}
      style={{ cursor: getCursor(toolMode) }}
    >
      <div className="absolute inset-0 bg-[#0a0a0a] pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(139,92,246,0.08),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.6))]" />
      </div>

      <div
        className={`absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2 py-1 rounded-full bg-white/[0.05] border border-white/[0.06] transition-all duration-300 pointer-events-none ${
          isSaving ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
        }`}
      >
        <div className="w-1 h-1 rounded-full bg-purple-400 animate-pulse shadow-[0_0_8px_#8b5cf6]" />
        <span className="text-[10px] text-white/35">Saving…</span>
      </div>

      {saveError && (
        <div
          role="alert"
          className="absolute top-12 right-3 z-10 px-3 py-1.5 rounded-lg bg-red-950 border border-red-500/40 text-[11px] text-red-200"
        >
          {saveError}
        </div>
      )}

      {toolMode !== "pointer" && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1a1a1a] border border-white/[0.08] shadow-lg pointer-events-none select-none">
          <span className="text-[10px] text-white/70 uppercase tracking-wide">
            {toolMode} MODE
          </span>
          <kbd className="text-[9px] text-white/40 bg-white/[0.05] border border-white/[0.06] px-1 py-px rounded font-mono">
            {(({ grab: "H", scissors: "C", magic: "M", copy: "D" }) as Record<string, string>)[toolMode] ?? "V"}
          </kbd>
          <span className="text-[9px] text-white/30">· Press V to exit</span>
        </div>
      )}

      {toolMode === "scissors" && (
        <div className="absolute inset-0 pointer-events-none bg-red-500/5 z-[5]" />
      )}
      {toolMode === "magic" && (
        <div className="absolute inset-0 pointer-events-none bg-purple-500/5 z-[5]" />
      )}

      <ReactFlow
        nodes={displayNodes}
        edges={displayEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onEdgeClick={onEdgeClick}
        onDoubleClick={onPaneDoubleClick}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        fitView
        style={{ background: "transparent" }}
        deleteKeyCode={["Delete", "Backspace"]}
        proOptions={{ hideAttribution: true }}
        {...rfProps}
      >
        <Background variant={BackgroundVariant.Dots} gap={28} size={1} color="rgba(255,255,255,0.05)" />
        <MiniMap
          style={{ background: "#111", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 8 }}
          maskColor="rgba(0,0,0,0.65)"
          nodeColor="#2a2a2a"
          position="bottom-right"
        />
        <Controls
          style={{ background: "#111", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 8 }}
          showInteractive={false}
          position="bottom-left"
        />
      </ReactFlow>

      <BottomToolbar
        onUndo={undo}
        onRedo={redo}
        onRun={runWorkflow}
        isRunning={isRunning}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onAddNode={addNode}
        toolMode={toolMode}
        onToolModeChange={setToolMode}
        onDuplicate={duplicateSelected}
        selectedCount={selectedNodeIds.length}
        selectedNodeIds={selectedNodeIds}
      />

      <style>{`
        .running-node > div {
          animation: nf-node-pulse 1.5s ease-in-out infinite !important;
        }
        @keyframes nf-node-pulse {
          0%,100% { box-shadow: 0 0 0 2px #8b5cf6, 0 0 20px 4px rgba(139,92,246,0.4); }
          50%      { box-shadow: 0 0 0 2px #a78bfa, 0 0 32px 8px rgba(139,92,246,0.65); }
        }
        .cycle-node > div {
          animation: nf-cycle-flash 1s ease-in-out infinite !important;
        }
        @keyframes nf-cycle-flash {
          0%,100% { box-shadow: 0 0 0 2px #ef4444, 0 0 16px 4px rgba(239,68,68,0.3); border-color: rgba(239,68,68,0.6); }
          50%     { box-shadow: 0 0 0 2px #f87171, 0 0 28px 8px rgba(239,68,68,0.5); border-color: rgba(248,113,113,0.8); }
        }
        .failed-node > div {
          animation: nf-failed-glow 2s ease-in-out infinite !important;
        }
        @keyframes nf-failed-glow {
          0%,100% { box-shadow: 0 0 0 2px #ef4444, 0 0 14px 3px rgba(239,68,68,0.35); border-color: rgba(239,68,68,0.55); }
          50%     { box-shadow: 0 0 0 2px #dc2626, 0 0 20px 5px rgba(220,38,38,0.25); border-color: rgba(220,38,38,0.4); }
        }
        .rejected-node > div {
          animation: nf-rejected-flash 1.5s ease-out forwards !important;
        }
        @keyframes nf-rejected-flash {
          0%   { box-shadow: 0 0 0 2px #f87171, 0 0 24px 6px rgba(248,113,113,0.55); border-color: rgba(248,113,113,0.7); }
          60%  { box-shadow: 0 0 0 2px #ef4444, 0 0 16px 4px rgba(239,68,68,0.35); border-color: rgba(239,68,68,0.5); }
          100% { box-shadow: none; border-color: rgba(255,255,255,0.08); }
        }
        .scissors-edge .react-flow__edge-path { cursor: pointer !important; }
        .scissors-edge:hover .react-flow__edge-path {
          stroke: #f87171 !important; stroke-width: 2.5px !important;
          filter: drop-shadow(0 0 4px rgba(248,113,113,0.5));
        }
        .edge-flash .react-flow__edge-path {
          animation: edge-flash 0.3s ease-out;
        }
        @keyframes edge-flash {
          0%   { stroke: #a78bfa; stroke-width: 4px; filter: drop-shadow(0 0 16px #a78bfa); }
          100% { stroke: #8b5cf6; stroke-width: 1.8px; filter: drop-shadow(0 0 6px rgba(139,92,246,0.4)); }
        }
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in { animation: fade-in 0.25s ease; }
        .react-flow__edge-path {
          stroke: #8b5cf6 !important;
          transition: stroke 0.15s, stroke-width 0.15s, filter 0.15s;
        }
        .react-flow__node { box-shadow: none !important; transition: filter 0.15s; }
        .react-flow__node.selected > div {
          border-color: rgba(139,92,246,0.6) !important;
          box-shadow: 0 0 0 1px rgba(139,92,246,0.4) !important;
        }
        .react-flow__controls button {
          background: #1a1a1a !important;
          border-color: rgba(255,255,255,0.06) !important;
          color: rgba(255,255,255,0.4) !important;
        }
        .react-flow__controls button:hover {
          background: #252525 !important;
          color: rgba(255,255,255,0.7) !important;
        }
        @keyframes shimmer {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        .animate-shimmer { animation: shimmer 1.5s infinite; }
      `}</style>
    </div>
  );
}

// ── Public component (forwardRef wrapper) ─────────────────────────────────────

const Canvas = forwardRef<CanvasHandle, { workflowId: string }>(
  function Canvas({ workflowId }, ref) {
    return (
      <ReactFlowProvider>
        <CanvasInner workflowId={workflowId} imperativeRef={ref} />
      </ReactFlowProvider>
    );
  }
);

export default Canvas;