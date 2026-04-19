"use client";

import { type CSSProperties, type ReactNode, useState, useCallback } from "react";
import { Handle, Position } from "reactflow";
import { X, Download, Copy, Check, Maximize2 } from "lucide-react";

function cn(...classes: (string | boolean | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

export interface NodeHandle {
  id: string;
  label: string;
  type: "source" | "target";
  position: Position;
  color?: string;
  topOffset?: number;
}

interface BaseNodeWrapperProps {
  label: string;
  typeLabel: string;
  accentColor: string;
  children: ReactNode;
  handles?: NodeHandle[];
  output?: unknown;
  isRunning?: boolean;
  width?: number;
  selected?: boolean;
  dragging?: boolean;
}

function isImageUrl(value: string): boolean {
  return (
    /\.(png|jpe?g|webp|gif)(\?|$)/i.test(value) ||
    value.includes("transloadit.com") ||
    (value.startsWith("https://") && /image/i.test(value))
  );
}

// ── Lightbox ──────────────────────────────────────────────────────────────────

interface LightboxProps {
  src: string;
  onClose: () => void;
}

function Lightbox({ src, onClose }: LightboxProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = useCallback(async () => {
    await navigator.clipboard.writeText(src);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [src]);

  const handleDownload = useCallback(() => {
    const a = document.createElement("a");
    a.href = src;
    a.download = src.split("/").pop() ?? "output.png";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.click();
  }, [src]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center"
      style={{ background: "rgba(0,0,0,0.92)" }}
      onClick={onClose}
    >
      {/* Toolbar */}
      <div
        className="absolute top-4 right-4 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={handleCopyUrl}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors"
          style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)" }}
        >
          {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
          {copied ? "Copied!" : "Copy URL"}
        </button>
        <button
          onClick={handleDownload}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors"
          style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.7)" }}
        >
          <Download size={12} />
          Download
        </button>
        <button
          onClick={onClose}
          className="flex items-center justify-center w-8 h-8 rounded-lg transition-colors"
          style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}
        >
          <X size={14} />
        </button>
      </div>

      {/* Image */}
      <div
        className="max-w-[90vw] max-h-[85vh] rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        style={{ border: "1px solid rgba(255,255,255,0.1)" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="output"
          className="max-w-full max-h-[85vh] object-contain"
          style={{ display: "block" }}
        />
      </div>

      {/* Filename caption */}
      <p
        className="mt-3 text-[11px] font-mono"
        style={{ color: "rgba(255,255,255,0.25)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {src.split("/").pop()}
      </p>
    </div>
  );
}

// ── Text output with copy ─────────────────────────────────────────────────────

function CopyableText({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [text]);

  return (
    <div className="relative group">
      <div className="text-[10px] text-emerald-400/80 bg-emerald-500/[0.06] rounded-lg p-2 border border-emerald-500/[0.1] break-words max-h-[80px] overflow-y-auto leading-relaxed font-mono pr-7">
        {text}
      </div>
      <button
        onClick={handleCopy}
        className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md"
        style={{ background: "rgba(255,255,255,0.06)" }}
        title="Copy output"
      >
        {copied
          ? <Check size={10} className="text-emerald-400" />
          : <Copy size={10} style={{ color: "rgba(255,255,255,0.4)" }} />
        }
      </button>
    </div>
  );
}

// ── BaseNodeWrapper ───────────────────────────────────────────────────────────

export default function BaseNodeWrapper({
  label,
  typeLabel,
  accentColor,
  children,
  handles = [],
  output,
  isRunning,
  width = 220,
  selected = false,
  dragging = false,
}: BaseNodeWrapperProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const leftHandles = handles.filter((h) => h.position === Position.Left);
  const rightHandles = handles.filter((h) => h.position === Position.Right);
  const otherHandles = handles.filter(
    (h) => h.position !== Position.Left && h.position !== Position.Right
  );

  function getHandleStyle(
    h: NodeHandle,
    sideHandles: NodeHandle[],
    idx: number
  ): CSSProperties {
    const base: CSSProperties = {
      background: h.color ?? "#8b5cf6",
      border: "2px solid #0a0a0a",
      width: 10,
      height: 10,
    };
    if (h.topOffset !== undefined) {
      return { ...base, top: h.topOffset, transform: "translateY(0)" };
    }
    if (sideHandles.length > 1) {
      const spacing = 100 / (sideHandles.length + 1);
      return {
        ...base,
        top: `${spacing * (idx + 1)}%`,
        transform: "translateY(-50%)",
      };
    }
    return base;
  }

  const hasOutput = output !== undefined && output !== null && output !== "";
  const outputStr = hasOutput ? String(output) : "";
  const outputIsImage = hasOutput && isImageUrl(outputStr);

  return (
    <>
      {/* Lightbox rendered outside node so it escapes overflow:hidden */}
      {lightboxOpen && outputIsImage && (
        <Lightbox src={outputStr} onClose={() => setLightboxOpen(false)} />
      )}

      <div
        style={{ width, background: "#161616" }}
        className={cn(
          "relative rounded-xl transition-all duration-200 select-none",
          "border border-white/[0.08] hover:border-white/[0.14]",
          "hover:shadow-[0_4px_20px_rgba(0,0,0,0.4)]",
          selected &&
            "ring-1 ring-[#8b5cf6] shadow-[0_0_20px_rgba(139,92,246,0.3)] border-white/[0.14]",
          dragging && "scale-[1.02]",
          isRunning &&
            "border-purple-500/70 shadow-[0_0_0_1px_rgba(139,92,246,0.5),0_0_24px_6px_rgba(139,92,246,0.25)]"
        )}
      >
        {/* Header */}
        <div className="flex items-center gap-2 px-3 pt-2.5 pb-2 border-b border-white/[0.05]">
          <div className={`w-[7px] h-[7px] rounded-full shrink-0 ${accentColor}`} />
          <span className="text-[10px] font-semibold text-white/38 uppercase tracking-widest leading-none flex-1 truncate">
            {typeLabel}
          </span>
          {isRunning && (
            <div className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse shrink-0" />
          )}
        </div>

        {/* Body */}
        <div className="p-3">
          {label && label !== typeLabel && (
            <p className="text-[11px] text-white/40 mb-2 truncate leading-none">
              {label}
            </p>
          )}
          {children}
        </div>

        {/* Output */}
        {hasOutput && (
          <div className="px-3 pb-3 -mt-1">
            <div className="flex items-start gap-1.5 animate-fade-in">
              <div className="w-px self-stretch bg-emerald-500/20 shrink-0 ml-0.5 mt-0.5 rounded-full" />
              <div className="flex-1 min-w-0">
                {outputIsImage ? (
                  /* Image preview + expand button */
                  <div
                    className="relative group rounded-lg overflow-hidden border border-emerald-500/[0.15] bg-emerald-500/[0.04] cursor-zoom-in"
                    onClick={() => setLightboxOpen(true)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={outputStr}
                      alt="output"
                      className="w-full object-cover max-h-48 rounded-lg"
                      onError={(e) => {
                        const parent = e.currentTarget.parentElement;
                        if (parent) {
                          parent.innerHTML = `<p class="text-[10px] text-emerald-400/80 p-2 break-all font-mono">${outputStr}</p>`;
                        }
                      }}
                    />
                    {/* Hover overlay */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-white"
                        style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
                      >
                        <Maximize2 size={11} />
                        View full
                      </div>
                    </div>
                    {/* Filename */}
                    <p className="text-[9px] text-emerald-400/40 px-2 pb-1.5 truncate font-mono">
                      {outputStr.split("/").pop()}
                    </p>
                  </div>
                ) : (
                  /* Text output with copy */
                  <CopyableText text={outputStr} />
                )}
              </div>
            </div>
          </div>
        )}

        {/* Left handles */}
        {leftHandles.map((h, i) => (
          <div key={h.id}>
            <div
              className="absolute text-[9px] text-white/28 leading-none pointer-events-none whitespace-nowrap"
              style={{
                right: "calc(100% + 10px)",
                top:
                  leftHandles.length <= 1
                    ? "50%"
                    : `${(100 / (leftHandles.length + 1)) * (i + 1)}%`,
                transform: "translateY(-50%)",
              }}
            >
              {h.label}
            </div>
            <Handle
              id={h.id}
              type="target"
              position={Position.Left}
              style={getHandleStyle(h, leftHandles, i)}
            />
          </div>
        ))}

        {/* Right handles */}
        {rightHandles.map((h, i) => (
          <Handle
            key={h.id}
            id={h.id}
            type="source"
            position={Position.Right}
            style={getHandleStyle(h, rightHandles, i)}
          />
        ))}

        {/* Top/bottom handles */}
        {otherHandles.map((h) => (
          <Handle
            key={h.id}
            id={h.id}
            type={h.type}
            position={h.position}
            style={{
              background: h.color ?? "#8b5cf6",
              border: "2px solid #0a0a0a",
              width: 10,
              height: 10,
            }}
          />
        ))}
      </div>
    </>
  );
}