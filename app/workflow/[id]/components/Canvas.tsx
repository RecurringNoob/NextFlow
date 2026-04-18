"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

// Legacy node types
import InputNode from "./nodes/InputNode";
import OutputNode from "./nodes/OutputNode";

import BottomToolbar from "./BottomToolbar";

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
  style: { stroke: "#8b5cf6", strokeWidth: 1.5 },
  markerEnd: { type: MarkerType.ArrowClosed, color: "#8b5cf6" },
  animated: true,
};

interface CanvasInnerProps {
  workflowId: string;
}

function CanvasInner({ workflowId }: CanvasInnerProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<NodeData>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<RFEdge>([]);
  const [executionResult, setExecutionResult] = useState<Record<string, unknown> | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [runningNodes, setRunningNodes] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<{ nodes: Node<NodeData>[]; edges: RFEdge[] }[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const isUndoRedo = useRef(false);
  const { screenToFlowPosition } = useReactFlow();

  // ── LOAD ──────────────────────────────────────────────────────────────────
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
          position: (n.config?.position as { x: number; y: number }) || { x: Math.random() * 400, y: Math.random() * 300 },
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
        console.error("Load failed:", err);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflowId]);

  // ── HISTORY ───────────────────────────────────────────────────────────────
  function pushHistory(n: Node<NodeData>[], e: RFEdge[]) {
    setHistory((prev) => {
      const slice = prev.slice(0, historyIndex + 1);
      const next = [...slice, { nodes: n, edges: e }];
      return next.slice(-50);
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

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ── AUTO-SAVE ─────────────────────────────────────────────────────────────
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
      } catch {
        // silent
      } finally {
        setIsSaving(false);
      }
    }, 800);
    return () => clearTimeout(t);
  }, [nodes, edges, workflowId]);

  // ── EXECUTION OUTPUT → NODES ───────────────────────────────────────────────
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

  // ── NODE CHANGE HANDLER ────────────────────────────────────────────────────
  const handleNodeChange = useCallback((id: string, newConfig: Record<string, unknown>) => {
    setNodes((nds) =>
      nds.map((node) =>
        node.id === id ? { ...node, data: { ...node.data, config: newConfig } } : node
      )
    );
  }, [setNodes]);

  // ── ADD NODE ───────────────────────────────────────────────────────────────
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

  // ── DRAG-DROP FROM SIDEBAR ─────────────────────────────────────────────────
  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData("nodeType");
      if (!type) return;
      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addNode(type, pos);
    },
    [screenToFlowPosition, edges]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  // ── DOUBLE-CLICK to add node ───────────────────────────────────────────────
  const onPaneDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addNode("TEXT", pos);
    },
    [screenToFlowPosition, edges]
  );

  // ── RUN ───────────────────────────────────────────────────────────────────
  async function runWorkflow() {
    try {
      setIsRunning(true);
      setRunningNodes(new Set(nodes.map((n) => n.id)));
      const res = await fetch(`/api/workflows/${workflowId}/run`, { method: "POST" });
      const data = await res.json();
      setExecutionResult(data.result);
    } catch (err) {
      console.error("Run failed:", err);
    } finally {
      setIsRunning(false);
      setRunningNodes(new Set());
    }
  }

  // Mark running nodes with glow class
  const displayNodes = nodes.map((n) => ({
    ...n,
    className: runningNodes.has(n.id) ? "running-node" : "",
  }));

  return (
    <div className="h-full w-full relative" onDrop={onDrop} onDragOver={onDragOver}>
      {/* Save indicator */}
      <div className="absolute top-3 right-3 z-10">
        <span className={`text-[10px] px-2 py-1 rounded-full transition-opacity ${isSaving
            ? "bg-white/[0.06] text-white/40 opacity-100"
            : "opacity-0"
          }`}>
          Saving…
        </span>
      </div>

      <ReactFlow
        nodes={displayNodes}
        edges={edges}
        onNodesChange={(changes) => {
          onNodesChange(changes);
        }}
        onEdgesChange={onEdgesChange}
        onConnect={(params: Connection) => {
          setEdges((eds) => addEdge({ ...params, id: crypto.randomUUID(), ...defaultEdgeOptions }, eds));
        }}
        onPaneClick={() => { }}
        onDoubleClick={onPaneDoubleClick}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        fitView
        style={{ background: "#0a0a0a" }}
        deleteKeyCode={["Delete", "Backspace"]}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1}
          color="#ffffff18"
        />
        <MiniMap
          style={{ background: "#111", border: "1px solid rgba(255,255,255,0.06)" }}
          maskColor="rgba(0,0,0,0.6)"
          nodeColor="#333"
          position="bottom-right"
        />
        <Controls
          style={{
            background: "#111",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: 8,
          }}
          showInteractive={false}
          position="bottom-left"
        />
      </ReactFlow>

      {/* Bottom Toolbar */}
      <BottomToolbar
        onUndo={undo}
        onRedo={redo}
        onRun={runWorkflow}
        isRunning={isRunning}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onAddNode={addNode}
      />

      {/* Running node glow styles */}
      <style>{`
        .running-node .react-flow__node-default,
        .running-node > div {
          box-shadow: 0 0 0 2px #8b5cf6, 0 0 20px 4px rgba(139,92,246,0.4) !important;
          animation: node-pulse 1.5s ease-in-out infinite;
        }
        @keyframes node-pulse {
          0%, 100% { box-shadow: 0 0 0 2px #8b5cf6, 0 0 20px 4px rgba(139,92,246,0.4); }
          50% { box-shadow: 0 0 0 2px #a78bfa, 0 0 32px 8px rgba(139,92,246,0.6); }
        }
        .react-flow__controls button {
          background: #111 !important;
          border-color: rgba(255,255,255,0.06) !important;
          color: rgba(255,255,255,0.5) !important;
        }
        .react-flow__controls button:hover {
          background: #1a1a1a !important;
          color: rgba(255,255,255,0.8) !important;
        }
        .react-flow__minimap-mask { fill: rgba(0,0,0,0.7) !important; }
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