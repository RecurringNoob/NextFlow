"use client";

import { useState, useCallback } from "react";
import Canvas from "./Canvas";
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

  // Stable toggles — avoid inline arrow function re-creation
  const toggleLeft = useCallback(() => setLeftCollapsed((v) => !v), []);
  const toggleRight = useCallback(() => setRightCollapsed((v) => !v), []);

  return (
    <div className="h-screen w-full flex flex-col bg-[#0a0a0a] overflow-hidden">
      {/* ── Top bar ──────────────────────────────────────────────────── */}
      <TopBar
        workflowName={workflowName}
        onNameChange={setWorkflowName}
      />

      {/* ── Three-column body ─────────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left sidebar */}
        <LeftSidebar
          collapsed={leftCollapsed}
          onToggle={toggleLeft}
        /*
         * onAddNode is intentionally omitted here — Canvas exposes it
         * internally via the BottomToolbar and double-click.
         * If you need cross-component node adding, lift Canvas's addNode
         * into EditorLayout state and pass it down to both.
         */
        />

        {/* Canvas — fills remaining horizontal space */}
        <div className="flex-1 min-w-0 relative overflow-hidden">
          <Canvas workflowId={workflowId} />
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