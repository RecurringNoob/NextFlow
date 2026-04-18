"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactFlow, {
  Background,
  BackgroundVariant,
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

import BottomToolbar, { type ToolMode } from "./BottomToolbar";

// ── Node type registry ───────────────────────────────────────────────────────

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

// ✨ UPGRADE: Enhanced edge style with glow
const defaultEdgeOptions = {
  style: {
    stroke: "#8b5cf6",
    strokeWidth: 1.8,
    filter: "drop-shadow(0 0 6px rgba(139,92,246,0.4))",
  },
  markerEnd: { type: MarkerType.ArrowClosed, color: "#8b5cf6" },
  animated: true,
};

// ── Tool mode → ReactFlow props ───────────────────────────────────────────────
function getReactFlowProps(mode: ToolMode) {
  switch (mode) {
    case "grab":
      return {
        panOnDrag: [1] as number[],
        selectionOnDrag: false,
        nodesDraggable: true,
        nodesConnectable: true,
        elementsSelectable: false,
        selectionMode: SelectionMode.Partial,
        panOnScroll: false,
      };
    case "magic":
      return {
        panOnDrag: false as false,
        selectionOnDrag: true,
        nodesDraggable: true,
        nodesConnectable: true,
        elementsSelectable: true,
        selectionMode: SelectionMode.Partial,
        panOnScroll: true,
      };
    case "scissors":
      return {
        panOnDrag: false as false,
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
        panOnDrag: false as false,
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
    case "grab": return "grab";
    case "scissors": return "crosshair";
    case "magic": return "cell";
    case "copy": return "copy";
    default: return "default";
  }
}

// ── Kahn's algorithm for cycle detection ────────────────────────────────────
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

// ── Canvas inner component ───────────────────────────────────────────────────

function CanvasInner({ workflowId }: { workflowId: string }) {
  const [nodes, setNodes, onNodesChange] = useNodesState<NodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<RFEdge>([]);
  const [executionResult, setExecutionResult] = useState<Record<string, unknown> | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [runningNodes, setRunningNodes] = useState<Set<string>>(new Set());
  const [cycleNodes, setCycleNodes] = useState<Set<string>>(new Set());

  // ✨ UPGRADE: Edge connect flash state
  const [flashEdgeId, setFlashEdgeId] = useState<string | null>(null);

  const [toolMode, setToolMode] = useState<ToolMode>("pointer");

  const [history, setHistory] = useState<{ nodes: Node<NodeData>[]; edges: RFEdge[] }[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const isUndoRedo = useRef(false);

  const { screenToFlowPosition, getNodes } = useReactFlow();

  // ── Load ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/workflows/${workflowId}`);
        if (!res.ok) return;
        const data: { graph: WorkflowGraph } = await res.json();
        if (!data?.graph) return;

        const rfNodes: Node<NodeData>[] = data.graph.nodes.map((n: BaseNode) => ({
          id: n.id,
          type: n.type,
          position: (n.config?.position as { x: number; y: number }) ?? {
            x: Math.random() * 400,
            y: Math.random() * 300,
          },
          data: { ...n, onChange: handleNodeChange },
        }));

        const rfEdges: RFEdge[] = data.graph.edges.map((e: GraphEdge) => ({
          id: e.id,
          source: e.source,
          target: e.target,
          ...defaultEdgeOptions,
        }));

        setNodes(rfNodes);
        setEdges(rfEdges);
        pushHistory(rfNodes, rfEdges);
      } catch (err) {
        console.error("Workflow load failed:", err);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflowId]);

  // ── History ───────────────────────────────────────────────────────────────

  function pushHistory(n: Node<NodeData>[], e: RFEdge[]) {
    setHistory((prev) => {
      const slice = prev.slice(0, historyIndex + 1);
      return [...slice, { nodes: n, edges: e }].slice(-50);
    });
    setHistoryIndex((i) => Math.min(i + 1, 49));
  }

  function undo() {
    if (historyIndex <= 0) return;
    isUndoRedo.current = true;
    const prev = history[historyIndex - 1];
    setNodes(prev.nodes.map((n) => ({ ...n, data: { ...n.data, onChange: handleNodeChange } })));
    setEdges(prev.edges);
    setHistoryIndex((i) => i - 1);
    setTimeout(() => { isUndoRedo.current = false; }, 50);
  }

  function redo() {
    if (historyIndex >= history.length - 1) return;
    isUndoRedo.current = true;
    const next = history[historyIndex + 1];
    setNodes(next.nodes.map((n) => ({ ...n, data: { ...n.data, onChange: handleNodeChange } })));
    setEdges(next.edges);
    setHistoryIndex((i) => i + 1);
    setTimeout(() => { isUndoRedo.current = false; }, 50);
  }

  // ── Duplicate selected nodes ───────────────────────────────────────────────

  const duplicateSelected = useCallback(() => {
    const selected = getNodes().filter((n) => n.selected);
    if (selected.length === 0) return;
    const OFFSET = 24;
    const copies: Node<NodeData>[] = selected.map((n) => ({
      ...n,
      id: crypto.randomUUID(),
      selected: false,
      position: { x: n.position.x + OFFSET, y: n.position.y + OFFSET },
      data: { ...n.data, id: crypto.randomUUID(), onChange: handleNodeChange },
    }));
    setNodes((nds) => {
      const deselected = nds.map((n) => ({ ...n, selected: false }));
      const next = [...deselected, ...copies];
      pushHistory(next, edges);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getNodes, edges]);

  // ── Keyboard shortcuts ────────────────────────────────────────────────────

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
          if (toolMode === "copy") {
            e.preventDefault();
            duplicateSelected();
          } else {
            setToolMode("copy");
          }
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolMode, duplicateSelected]);

  // ── Auto-save ─────────────────────────────────────────────────────────────

  useEffect(() => {
    if (nodes.length === 0 || isUndoRedo.current) return;
    const t = setTimeout(async () => {
      try {
        setIsSaving(true);
        const graph = {
          nodes: nodes.map((n) => ({
            id: n.id,
            type: n.data.type,
            label: n.data.label,
            config: { ...n.data.config, position: n.position },
          })),
          edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
        };
        await fetch(`/api/workflows/${workflowId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ graph }),
        });
      } catch { /* silent */ } finally {
        setIsSaving(false);
      }
    }, 800);
    return () => clearTimeout(t);
  }, [nodes, edges, workflowId]);

  // ── Merge execution output ────────────────────────────────────────────────

  useEffect(() => {
    if (!executionResult) return;
    setNodes((nds) =>
      nds.map((n) => {
        const output = executionResult[n.id];
        if (output === undefined) return n;
        const safeOutput =
          output === null || typeof output === "string" || typeof output === "number"
            ? output
            : String(output);
        return { ...n, data: { ...n.data, output: safeOutput } };
      })
    );
  }, [executionResult, setNodes]);

  // ── Node change handler ───────────────────────────────────────────────────

  const handleNodeChange = useCallback(
    (id: string, newConfig: Record<string, unknown>) => {
      setNodes((nds) =>
        nds.map((node) =>
          node.id === id ? { ...node, data: { ...node.data, config: newConfig } } : node
        )
      );
    },
    [setNodes]
  );

  // ── Add node ──────────────────────────────────────────────────────────────

  function addNode(type: string, position?: { x: number; y: number }) {
    const id = crypto.randomUUID();
    const pos = position ?? { x: 200 + Math.random() * 200, y: 150 + Math.random() * 200 };
    const newNode: Node<NodeData> = {
      id,
      type,
      position: pos,
      data: { id, type: type as never, label: type, config: {}, onChange: handleNodeChange },
    };
    setNodes((nds) => {
      const next = [...nds, newNode];
      pushHistory(next, edges);
      return next;
    });
  }

  // ── Scissors: cut edge on click ───────────────────────────────────────────

  const onEdgeClick = useCallback(
    (_evt: React.MouseEvent, edge: RFEdge) => {
      if (toolMode !== "scissors") return;
      setEdges((eds) => {
        const next = eds.filter((e) => e.id !== edge.id);
        pushHistory(nodes, next);
        return next;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [toolMode, nodes]
  );

  // ── Drag-drop from sidebar ────────────────────────────────────────────────

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData("nodeType");
      if (!type) return;
      addNode(type, screenToFlowPosition({ x: e.clientX, y: e.clientY }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [screenToFlowPosition, edges]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  // ── Double-click canvas → add TEXT node ───────────────────────────────────

  const onPaneDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if (toolMode === "grab" || toolMode === "scissors") return;
      addNode("TEXT", screenToFlowPosition({ x: e.clientX, y: e.clientY }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [screenToFlowPosition, edges, toolMode]
  );

  // ── Edge connect — with flash animation ───────────────────────────────────

  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((eds) => {
        const newEdgeId = crypto.randomUUID();
        const newEdge = { ...params, id: newEdgeId, ...defaultEdgeOptions };
        const next = addEdge(newEdge, eds);
        pushHistory(nodes, next);
        // ✨ UPGRADE: Flash the new edge
        setFlashEdgeId(newEdgeId);
        setTimeout(() => setFlashEdgeId(null), 300);
        return next;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodes]
  );

  // ── Execution animation (sequential node glow) ────────────────────────────

  async function animateExecution(order: string[]) {
    for (const nodeId of order) {
      setRunningNodes(new Set([nodeId]));
      await new Promise(r => setTimeout(r, 200));
    }
    setRunningNodes(new Set());
  }

  // ── Run workflow ──────────────────────────────────────────────────────────

  async function runWorkflow() {
    const cycle = detectCycle(nodes, edges);
    if (cycle.length > 0) {
      setCycleNodes(new Set(cycle));
      setTimeout(() => setCycleNodes(new Set()), 3000);
      return;
    }

    setCycleNodes(new Set());

    try {
      setIsRunning(true);
      // ✨ UPGRADE: Get topological order and animate execution
      const order = topologicalSort(nodes, edges);
      await animateExecution(order);

      // Set all nodes running for API call
      setRunningNodes(new Set(nodes.map((n) => n.id)));

      const res = await fetch(`/api/workflows/${workflowId}/run`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Run failed");
      setExecutionResult(data.result ?? {});
    } catch (err) {
      console.error("Run failed:", err);
    } finally {
      setIsRunning(false);
      setRunningNodes(new Set());
    }
  }

  // Simple Kahn's for execution order (reused)
  function topologicalSort(nodes: Node<NodeData>[], edges: RFEdge[]): string[] {
    const inDegree: Record<string, number> = {};
    const adj: Record<string, string[]> = {};
    nodes.forEach((n) => { inDegree[n.id] = 0; adj[n.id] = []; });
    edges.forEach((e) => { adj[e.source].push(e.target); inDegree[e.target]++; });
    const queue = nodes.filter((n) => inDegree[n.id] === 0).map((n) => n.id);
    const result: string[] = [];
    while (queue.length) {
      const cur = queue.shift()!;
      result.push(cur);
      for (const nb of adj[cur]) {
        if (--inDegree[nb] === 0) queue.push(nb);
      }
    }
    return result;
  }

  // ── Augment nodes / edges for display ────────────────────────────────────

  const displayNodes = nodes.map((n) => {
    const connectedHandles = edges
      .filter((e) => e.target === n.id)
      .map((e) => e.targetHandle)
      .filter(Boolean) as string[];

    return {
      ...n,
      className: runningNodes.has(n.id)
        ? "running-node"
        : cycleNodes.has(n.id)
          ? "cycle-node"
          : "",
      data: { ...n.data, connectedHandles },
    };
  });

  // ✨ UPGRADE: Highlight edges whose source node is running
  const displayEdges = edges.map((e) => {
    const isHighlighted = runningNodes.has(e.source);
    const isFlash = e.id === flashEdgeId;
    return {
      ...e,
      className: `${toolMode === "scissors" ? "scissors-edge" : ""} ${isFlash ? "edge-flash" : ""}`,
      style: isHighlighted
        ? { ...e.style, stroke: "#a78bfa", strokeWidth: 2.5, filter: "drop-shadow(0 0 12px rgba(167,139,250,0.6))" }
        : e.style,
    };
  });

  const rfProps = getReactFlowProps(toolMode);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      className="h-full w-full relative"
      onDrop={onDrop}
      onDragOver={onDragOver}
      style={{ cursor: getCursor(toolMode) }}
    >
      {/* ✨ UPGRADE: Layered background for cinematic depth */}
      <div className="absolute inset-0 bg-[#0a0a0a] pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(139,92,246,0.08),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.6))]" />
      </div>

      {/* Save indicator with enhanced pulse */}
      <div
        className={`absolute top-3 right-3 z-10 flex items-center gap-1.5 px-2 py-1 rounded-full bg-white/[0.05] border border-white/[0.06] transition-all duration-300 pointer-events-none ${isSaving ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"
          }`}
      >
        <div className="w-1 h-1 rounded-full bg-purple-400 animate-pulse shadow-[0_0_8px_#8b5cf6]" />
        <span className="text-[10px] text-white/35">Saving…</span>
      </div>

      {/* ✨ UPGRADE: Enhanced active tool badge */}
      {toolMode !== "pointer" && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1a1a1a] border border-white/[0.08] shadow-lg pointer-events-none select-none">
          <span className="text-[10px] text-white/70 uppercase tracking-wide">{toolMode} MODE</span>
          <kbd className="text-[9px] text-white/40 bg-white/[0.05] border border-white/[0.06] px-1 py-px rounded font-mono">
            {({ grab: "H", scissors: "C", magic: "M", copy: "D" } as Record<string, string>)[toolMode] ?? "V"}
          </kbd>
          <span className="text-[9px] text-white/30">· Press V to exit</span>
        </div>
      )}

      {/* ✨ UPGRADE: Tool mode overlays for visual feedback */}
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
        <Background
          variant={BackgroundVariant.Dots}
          gap={28}
          size={1}
          color="rgba(255,255,255,0.05)"
        />
        {/* ✨ UPGRADE: Removed MiniMap and Controls for cleaner product feel */}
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
      />

      <style>{`
        /* Running node glow */
        .running-node > div {
          animation: nf-node-pulse 1.5s ease-in-out infinite !important;
        }
        @keyframes nf-node-pulse {
          0%,  100% { box-shadow: 0 0 0 2px #8b5cf6, 0 0 20px 4px rgba(139,92,246,0.4); }
          50%        { box-shadow: 0 0 0 2px #a78bfa, 0 0 32px 8px rgba(139,92,246,0.65); }
        }

        /* Scissors: red-highlight hovered edges */
        .scissors-edge .react-flow__edge-path {
          cursor: pointer !important;
        }
        .scissors-edge:hover .react-flow__edge-path {
          stroke: #f87171 !important;
          stroke-width: 2.5px !important;
          filter: drop-shadow(0 0 4px rgba(248,113,113,0.5));
        }

        /* ✨ UPGRADE: Edge connect flash animation */
        .edge-flash .react-flow__edge-path {
          animation: edge-flash 0.3s ease-out;
        }
        @keyframes edge-flash {
          0% { stroke: #a78bfa; stroke-width: 4px; filter: drop-shadow(0 0 16px #a78bfa); }
          100% { stroke: #8b5cf6; stroke-width: 1.8px; filter: drop-shadow(0 0 6px rgba(139,92,246,0.4)); }
        }

        /* ✨ UPGRADE: Fade-in animation for node outputs */
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.25s ease;
        }

        /* ReactFlow overrides */
        .react-flow__edge-path {
          stroke: #8b5cf6 !important;
          transition: stroke 0.15s, stroke-width 0.15s, filter 0.15s;
        }
        .react-flow__node {
          box-shadow: none !important;
          transition: filter 0.15s;
        }
        .react-flow__node.selected > div {
          border-color: rgba(139,92,246,0.6) !important;
          box-shadow: 0 0 0 1px rgba(139,92,246,0.4) !important;
        }
      `}</style>
    </div>
  );
}

export default function Canvas({ workflowId }: { workflowId: string }) {
  return (
    <ReactFlowProvider>
      <CanvasInner workflowId={workflowId} />
    </ReactFlowProvider>
  );
}