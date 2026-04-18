"use client";

import { useState } from "react";
import Canvas from "./Canvas";
import LeftSidebar from "./LeftSidebar";
import RightSidebar from "./RightSidebar";
import TopBar from "./Topbar";

export default function EditorLayout({ workflowId }: { workflowId: string }) {
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [workflowName, setWorkflowName] = useState("Untitled");

  return (
    <div className="h-screen w-full flex flex-col bg-[#0a0a0a] overflow-hidden">
      <TopBar
        workflowName={workflowName}
        onNameChange={setWorkflowName}
      />
      <div className="flex flex-1 overflow-hidden">
        <LeftSidebar collapsed={leftCollapsed} onToggle={() => setLeftCollapsed(v => !v)} />
        <div className="flex-1 relative overflow-hidden">
          <Canvas workflowId={workflowId} />
        </div>
        <RightSidebar
          workflowId={workflowId}
          collapsed={rightCollapsed}
          onToggle={() => setRightCollapsed(v => !v)}
        />
      </div>
    </div>
  );
}