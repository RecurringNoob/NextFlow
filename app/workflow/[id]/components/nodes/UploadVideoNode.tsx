"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

export default function UploadVideoNode({ data }: NodeProps<NodeData>) {
  const preview = data.config?.videoUrl as string | undefined;

  return (
    <BaseNodeWrapper
      label="Upload Video"
      typeLabel="Upload Video"
      accentColor="bg-orange-400"
      output={data.output}
      handles={[
        { id: "output", label: "url", type: "source", position: Position.Right, color: "#fb923c" },
      ]}
    >
      {preview ? (
        <video
          src={preview}
          controls
          className="w-full h-28 rounded-lg border border-white/[0.06] object-cover"
        />
      ) : (
        <label className="flex flex-col items-center justify-center h-24 rounded-lg border border-dashed border-white/[0.12] cursor-pointer hover:border-orange-500/40 hover:bg-orange-500/[0.04] transition-colors">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-white/20 mb-1">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M15 10l4.553-2.069A1 1 0 0121 8.866v6.268a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          <span className="text-[10px] text-white/25">Click to upload video</span>
          <span className="text-[9px] text-white/15 mt-0.5">MP4, MOV, WebM, M4V</span>
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const url = URL.createObjectURL(file);
              data.onChange?.(data.id, { ...data.config, videoUrl: url, fileName: file.name });
            }}
          />
        </label>
      )}

      {preview && (
        <button
          className="mt-1.5 w-full text-[10px] text-white/30 hover:text-white/60 transition-colors text-center"
          onClick={() => data.onChange?.(data.id, { ...data.config, videoUrl: undefined })}
        >
          Remove
        </button>
      )}
    </BaseNodeWrapper>
  );
}