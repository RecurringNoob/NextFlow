"use client";

import { useCallback, useRef, useState } from "react";
import Canvas, { type CanvasHandle } from "./Canvas";
import LeftSidebar from "./LeftSidebar";
import RightSidebar from "./RightSidebar";
import TopBar from "./Topbar";

interface EditorLayoutProps {
  workflowId: string;
}

export default function EditorLayout({ workflowId }: EditorLayoutProps) {
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [workflowName, setWorkflowName] = useState("Untitled");

  // ✅ FIX: Canvas imperative handle — exposes addNode to siblings
  const canvasRef = useRef<CanvasHandle>(null);

  const toggleLeft = useCallback(() => setLeftCollapsed((v) => !v), []);
  const toggleRight = useCallback(() => setRightCollapsed((v) => !v), []);

  // ✅ FIX: Wire LeftSidebar clicks → Canvas.addNode
  const handleAddNode = useCallback((type: string) => {
    canvasRef.current?.addNode(type);
  }, []);

  // ✅ FIX: Persist workflow name to DB on change (debounced)
  const nameDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleNameChange = useCallback(
    (name: string) => {
      setWorkflowName(name);
      if (nameDebounce.current) clearTimeout(nameDebounce.current);
      nameDebounce.current = setTimeout(async () => {
        try {
          await fetch(`/api/workflows/${workflowId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name }),
          });
        } catch {
          /* silent */
        }
      }, 800);
    },
    [workflowId]
  );

  return (
    <div className="h-screen w-full flex flex-col bg-[#0a0a0a] overflow-hidden">
      {/* Top bar */}
      <TopBar workflowName={workflowName} onNameChange={handleNameChange} />

      {/* Three-column body */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left sidebar — onAddNode now wired */}
        <LeftSidebar
          collapsed={leftCollapsed}
          onToggle={toggleLeft}
          onAddNode={handleAddNode}
        />

        {/* Canvas — fills remaining space, receives ref */}
        <div className="flex-1 min-w-0 relative overflow-hidden">
          <Canvas ref={canvasRef} workflowId={workflowId} />
        </div>

        {/* Right sidebar */}
        <RightSidebar
          workflowId={workflowId}
          collapsed={rightCollapsed}
          onToggle={toggleRight}
        />
      </div>
    </div>
  );
}