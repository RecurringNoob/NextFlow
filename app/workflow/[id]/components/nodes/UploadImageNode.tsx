"use client";

import { Position, type NodeProps } from "reactflow";
import type { NodeData } from "@/lib/types/ui";
import BaseNodeWrapper from "./BaseNodeWrapper";

export default function UploadImageNode({ data }: NodeProps<NodeData>) {
  const preview = data.config?.imageUrl as string | undefined;

  return (
    <BaseNodeWrapper
      label="Upload Image"
      typeLabel="Upload Image"
      accentColor="bg-green-400"
      output={data.output}
      handles={[
        { id: "output", label: "url", type: "source", position: Position.Right, color: "#4ade80" },
      ]}
    >
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview}
          alt="preview"
          className="w-full h-28 object-cover rounded-lg border border-white/[0.06]"
        />
      ) : (
        <label className="flex flex-col items-center justify-center h-24 rounded-lg border border-dashed border-white/[0.12] cursor-pointer hover:border-green-500/40 hover:bg-green-500/[0.04] transition-colors">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-white/20 mb-1">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M14 8h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span className="text-[10px] text-white/25">Click to upload image</span>
          <span className="text-[9px] text-white/15 mt-0.5">JPG, PNG, WebP, GIF</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const url = URL.createObjectURL(file);
              data.onChange?.(data.id, { ...data.config, imageUrl: url, fileName: file.name });
            }}
          />
        </label>
      )}

      {preview && (
        <button
          className="mt-1.5 w-full text-[10px] text-white/30 hover:text-white/60 transition-colors text-center"
          onClick={() => data.onChange?.(data.id, { ...data.config, imageUrl: undefined })}
        >
          Remove
        </button>
      )}
    </BaseNodeWrapper>
  );
}