"use client";

import {
  type CSSProperties,
  type ReactNode,
  useState,
  useCallback,
  useEffect,
} from "react";
import { createPortal } from "react-dom";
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
  runInfo?: string;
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
  const [visible, setVisible] = useState(false);

  // Fade in on mount
  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") handleClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleClose() {
    setVisible(false);
    setTimeout(onClose, 200); // wait for fade-out
  }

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

  const content = (
    <div
      onClick={handleClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: `rgba(0,0,0,${visible ? 0.88 : 0})`,
        transition: "background 0.2s ease",
        cursor: "zoom-out",
      }}
    >
      {/* Toolbar */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "absolute",
          top: 16,
          right: 16,
          display: "flex",
          alignItems: "center",
          gap: 8,
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(-8px)",
          transition: "opacity 0.2s ease, transform 0.2s ease",
        }}
      >
        <button
          onClick={handleCopyUrl}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "6px 12px",
            borderRadius: 8,
            background: "rgba(255,255,255,0.10)",
            border: "1px solid rgba(255,255,255,0.08)",
            color: copied ? "#34d399" : "rgba(255,255,255,0.75)",
            fontSize: 11,
            fontWeight: 500,
            cursor: "pointer",
            transition: "background 0.15s, color 0.15s",
          }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "Copied!" : "Copy URL"}
        </button>

        <button
          onClick={handleDownload}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "6px 12px",
            borderRadius: 8,
            background: "rgba(255,255,255,0.10)",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.75)",
            fontSize: 11,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          <Download size={12} />
          Download
        </button>

        <button
          onClick={handleClose}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 32,
            height: 32,
            borderRadius: 8,
            background: "rgba(255,255,255,0.10)",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.5)",
            cursor: "pointer",
          }}
        >
          <X size={14} />
        </button>
      </div>

      {/* Image */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "90vw",
          maxHeight: "82vh",
          borderRadius: 12,
          overflow: "hidden",
          border: "1px solid rgba(255,255,255,0.10)",
          boxShadow: "0 32px 80px rgba(0,0,0,0.6)",
          opacity: visible ? 1 : 0,
          transform: visible ? "scale(1) translateY(0)" : "scale(0.94) translateY(12px)",
          transition: "opacity 0.22s ease, transform 0.22s ease",
          cursor: "default",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="output"
          style={{
            display: "block",
            maxWidth: "90vw",
            maxHeight: "82vh",
            objectFit: "contain",
          }}
        />
      </div>

      {/* Filename */}
      <p
        onClick={(e) => e.stopPropagation()}
        style={{
          marginTop: 12,
          fontSize: 11,
          fontFamily: "monospace",
          color: "rgba(255,255,255,0.22)",
          opacity: visible ? 1 : 0,
          transition: "opacity 0.2s ease",
        }}
      >
        {src.split("/").pop()}
      </p>
    </div>
  );

  return createPortal(content, document.body);
}

// ── CopyableText ──────────────────────────────────────────────────────────────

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
        style={{ background: "rgba(255,255,255,0.06)", cursor: "pointer" }}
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
  runInfo,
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
                  <div
                    className="relative group rounded-lg overflow-hidden border border-emerald-500/[0.15] bg-emerald-500/[0.04]"
                    style={{ cursor: "zoom-in" }}
                    onClick={() => setLightboxOpen(true)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={outputStr}
                      alt="output"
                      className="w-full object-cover max-h-48"
                      onError={(e) => {
                        const parent = e.currentTarget.parentElement;
                        if (parent) {
                          parent.innerHTML = `<p style="font-size:10px;color:rgba(52,211,153,0.8);padding:8px;word-break:break-all;font-family:monospace">${outputStr}</p>`;
                        }
                      }}
                    />
                    {/* Hover overlay */}
                    <div
                      className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      style={{ background: "rgba(0,0,0,0.45)" }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "6px 10px",
                          borderRadius: 8,
                          background: "rgba(0,0,0,0.65)",
                          backdropFilter: "blur(6px)",
                          color: "rgba(255,255,255,0.9)",
                          fontSize: 11,
                          fontWeight: 500,
                        }}
                      >
                        <Maximize2 size={11} />
                        View full size
                      </div>
                    </div>
                    {/* Filename */}
                    <p className="text-[9px] text-emerald-400/40 px-2 py-1 truncate font-mono">
                      {outputStr.split("/").pop()}
                    </p>
                  </div>
                ) : (
                  <CopyableText text={outputStr} />
                )}
              </div>
            </div>
          </div>
        )}

        {runInfo && (
          <p className="px-3 pb-2 text-[9px] text-white/35 font-mono">{runInfo}</p>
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