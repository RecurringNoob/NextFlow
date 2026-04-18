"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth, useUser, SignOutButton } from "@clerk/nextjs";

const WORDS = ["imagine", "automate", "create", "orchestrate", "build", "ship"];

const WORKFLOW_NODES = [
  { x: 12, y: 28, label: "Upload Image", color: "#4ade80", delay: 0 },
  { x: 38, y: 15, label: "Run LLM", color: "#a78bfa", delay: 0.15 },
  { x: 64, y: 28, label: "Crop Image", color: "#facc15", delay: 0.3 },
  { x: 38, y: 55, label: "Extract Frame", color: "#f472b6", delay: 0.45 },
  { x: 82, y: 52, label: "Output", color: "#9ca3af", delay: 0.6 },
];

const EDGES = [
  { x1: 22, y1: 30, x2: 38, y2: 20 },
  { x1: 48, y1: 20, x2: 64, y2: 30 },
  { x1: 74, y1: 32, x2: 82, y2: 50 },
  { x1: 38, y1: 58, x2: 82, y2: 54 },
  { x1: 22, y1: 34, x2: 38, y2: 52 },
];

export default function Home() {
  const [wordIndex, setWordIndex] = useState(0);
  const [fading, setFading] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const heroRef = useRef<HTMLDivElement>(null);
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const avatarInitial =
    user?.firstName?.[0]?.toUpperCase() ??
    user?.emailAddresses?.[0]?.emailAddress?.[0]?.toUpperCase() ??
    "?";

  useEffect(() => {
    const interval = setInterval(() => {
      setFading(true);
      setTimeout(() => {
        setWordIndex((i) => (i + 1) % WORDS.length);
        setFading(false);
      }, 300);
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!heroRef.current) return;
      const rect = heroRef.current.getBoundingClientRect();
      setMousePos({
        x: ((e.clientX - rect.left) / rect.width) * 100,
        y: ((e.clientY - rect.top) / rect.height) * 100,
      });
    };
    window.addEventListener("mousemove", handler);
    return () => window.removeEventListener("mousemove", handler);
  }, []);

  return (
    <div className="min-h-screen bg-[#080808] text-white overflow-x-hidden" style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Serif+Display:ital@0;1&display=swap');

        * { box-sizing: border-box; }

        .word-swap {
          transition: opacity 0.3s ease, transform 0.3s ease;
        }
        .word-swap.fading {
          opacity: 0;
          transform: translateY(-8px);
        }

        .node-float {
          animation: nodeFloat 6s ease-in-out infinite;
        }
        @keyframes nodeFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }

        .edge-draw {
          stroke-dasharray: 200;
          stroke-dashoffset: 200;
          animation: drawEdge 1.5s ease forwards;
        }
        @keyframes drawEdge {
          to { stroke-dashoffset: 0; }
        }

        .glow-pulse {
          animation: glowPulse 3s ease-in-out infinite;
        }
        @keyframes glowPulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.8; }
        }

        .fade-up {
          opacity: 0;
          transform: translateY(24px);
          animation: fadeUp 0.8s ease forwards;
        }
        @keyframes fadeUp {
          to { opacity: 1; transform: translateY(0); }
        }

        .card-hover {
          transition: transform 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease;
        }
        .card-hover:hover {
          transform: translateY(-4px);
          border-color: rgba(139, 92, 246, 0.3);
          box-shadow: 0 20px 60px rgba(139, 92, 246, 0.12);
        }

        .btn-primary {
          position: relative;
          overflow: hidden;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .btn-primary::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent);
          transform: translateX(-100%);
          transition: transform 0.5s ease;
        }
        .btn-primary:hover::before {
          transform: translateX(100%);
        }
        .btn-primary:hover {
          transform: translateY(-1px);
          box-shadow: 0 12px 40px rgba(139, 92, 246, 0.45);
        }

        .noise-bg::after {
          content: '';
          position: absolute;
          inset: 0;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.04'/%3E%3C/svg%3E");
          pointer-events: none;
          opacity: 0.4;
        }

        .grid-bg {
          background-image:
            linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px);
          background-size: 40px 40px;
        }

        .tag {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: 20px;
          border: 1px solid rgba(255,255,255,0.08);
          background: rgba(255,255,255,0.04);
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.06em;
          color: rgba(255,255,255,0.45);
          text-transform: uppercase;
        }
      `}</style>

      {/* Nav */}
      <nav style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
        padding: "16px 32px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        borderBottom: "1px solid rgba(255,255,255,0.04)",
        background: "rgba(8,8,8,0.85)",
        backdropFilter: "blur(20px)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: "linear-gradient(135deg, #8b5cf6, #a78bfa)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 13, fontWeight: 700, color: "white",
            boxShadow: "0 0 16px rgba(139,92,246,0.4)",
          }}>N</div>
          <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.02em", color: "rgba(255,255,255,0.9)" }}>
            NextFlow
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "28px" }}>
          {["Docs", "Pricing", "Blog"].map((item) => (
            <a key={item} href="#" style={{
              fontSize: 13, color: "rgba(255,255,255,0.45)",
              textDecoration: "none", fontWeight: 500,
              transition: "color 0.2s",
            }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.85)")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.45)")}
            >{item}</a>
          ))}
          <div style={{ width: 1, height: 16, background: "rgba(255,255,255,0.08)" }} />

          {isSignedIn ? (
            // ── Signed-in state ──────────────────────────────────────────
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Link href="/dashboard" className="btn-primary" style={{
                fontSize: 13, fontWeight: 600,
                padding: "7px 16px", borderRadius: 8,
                background: "linear-gradient(135deg, #8b5cf6, #7c3aed)",
                color: "white", textDecoration: "none",
                border: "1px solid rgba(139,92,246,0.4)",
              }}>
                Open app
              </Link>
              <SignOutButton redirectUrl="/">
                <button style={{
                  fontSize: 13, color: "rgba(255,255,255,0.4)",
                  background: "none", border: "none", cursor: "pointer",
                  fontWeight: 500, padding: "7px 10px", borderRadius: 8,
                  transition: "color 0.2s",
                  fontFamily: "inherit",
                }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.75)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.4)")}
                >
                  Sign out
                </button>
              </SignOutButton>
              <div style={{
                width: 28, height: 28, borderRadius: "50%",
                background: "linear-gradient(135deg, #8b5cf6, #a78bfa)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, fontWeight: 700, color: "white",
                flexShrink: 0,
              }}>
                {avatarInitial}
              </div>
            </div>
          ) : (
            // ── Signed-out state ─────────────────────────────────────────
            <>
              <Link href="/sign-in" style={{
                fontSize: 13, color: "rgba(255,255,255,0.55)",
                textDecoration: "none", fontWeight: 500,
              }}>Sign in</Link>
              <Link href="/sign-up" className="btn-primary" style={{
                fontSize: 13, fontWeight: 600,
                padding: "7px 16px", borderRadius: 8,
                background: "linear-gradient(135deg, #8b5cf6, #7c3aed)",
                color: "white", textDecoration: "none",
                border: "1px solid rgba(139,92,246,0.4)",
              }}>
                Get started
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* Hero */}
      <section
        ref={heroRef}
        className="noise-bg"
        style={{
          position: "relative", minHeight: "100vh",
          display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center",
          padding: "120px 32px 80px",
          overflow: "hidden",
        }}
      >
        {/* Radial glow that follows mouse */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: `radial-gradient(ellipse 60% 50% at ${mousePos.x}% ${mousePos.y}%, rgba(139,92,246,0.12) 0%, transparent 70%)`,
          transition: "background 0.1s ease",
        }} />

        {/* Static ambient glows */}
        <div className="glow-pulse" style={{
          position: "absolute", top: "20%", left: "15%",
          width: 400, height: 400, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(139,92,246,0.08) 0%, transparent 70%)",
          pointerEvents: "none",
        }} />
        <div className="glow-pulse" style={{
          position: "absolute", bottom: "20%", right: "15%",
          width: 300, height: 300, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(167,139,250,0.06) 0%, transparent 70%)",
          pointerEvents: "none",
          animationDelay: "1.5s",
        }} />

        <div style={{ position: "relative", zIndex: 1, textAlign: "center", maxWidth: 780 }}>
          {/* Badge */}
          <div className="fade-up" style={{ marginBottom: 28, animationDelay: "0s" }}>
            <span className="tag">
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 8px #4ade80" }} />
              Visual AI Workflow Builder
            </span>
          </div>

          {/* Headline */}
          <h1 className="fade-up" style={{
            animationDelay: "0.1s",
            fontFamily: "'DM Serif Display', serif",
            fontSize: "clamp(48px, 7vw, 88px)",
            fontWeight: 400,
            lineHeight: 1.05,
            letterSpacing: "-0.03em",
            color: "rgba(255,255,255,0.95)",
            marginBottom: 12,
          }}>
            A canvas to
          </h1>
          <h1 className="fade-up" style={{
            animationDelay: "0.15s",
            fontFamily: "'DM Serif Display', serif",
            fontSize: "clamp(48px, 7vw, 88px)",
            fontWeight: 400,
            lineHeight: 1.05,
            letterSpacing: "-0.03em",
            marginBottom: 36,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 16, flexWrap: "wrap",
          }}>
            <em style={{ fontStyle: "italic", color: "rgba(255,255,255,0.3)" }}>anything</em>
            <span
              className={`word-swap${fading ? " fading" : ""}`}
              style={{
                background: "linear-gradient(135deg, #a78bfa, #8b5cf6)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              {WORDS[wordIndex]}
            </span>
          </h1>

          {/* Subhead */}
          <p className="fade-up" style={{
            animationDelay: "0.25s",
            fontSize: 17, lineHeight: 1.7,
            color: "rgba(255,255,255,0.4)",
            maxWidth: 520, margin: "0 auto 48px",
            fontWeight: 400,
          }}>
            Drag nodes, wire them together, run AI pipelines — no code required.
            From image processing to LLM chains, build it visually.
          </p>

          {/* CTAs */}
          <div className="fade-up" style={{
            animationDelay: "0.35s",
            display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap",
          }}>
            <Link href="/sign-up" className="btn-primary" style={{
              display: "inline-flex", alignItems: "center", gap: 8,
              padding: "14px 28px", borderRadius: 10,
              background: "linear-gradient(135deg, #8b5cf6, #7c3aed)",
              color: "white", textDecoration: "none",
              fontSize: 14, fontWeight: 600,
              border: "1px solid rgba(139,92,246,0.5)",
              boxShadow: "0 4px 24px rgba(139,92,246,0.3)",
            }}>
              Start building free
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M3 7h8M8 4l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
            <a href="#demo" style={{
              display: "inline-flex", alignItems: "center", gap: 8,
              padding: "14px 28px", borderRadius: 10,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "rgba(255,255,255,0.65)", textDecoration: "none",
              fontSize: 14, fontWeight: 500,
              transition: "all 0.2s ease",
            }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.07)";
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.14)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
              }}
            >
              See how it works
            </a>
          </div>
        </div>

        {/* Workflow preview */}
        <div className="fade-up" id="demo" style={{
          animationDelay: "0.5s",
          position: "relative", zIndex: 1,
          marginTop: 72, width: "100%", maxWidth: 860,
        }}>
          <div style={{
            borderRadius: 16,
            border: "1px solid rgba(255,255,255,0.07)",
            background: "rgba(255,255,255,0.02)",
            backdropFilter: "blur(10px)",
            overflow: "hidden",
            boxShadow: "0 40px 120px rgba(0,0,0,0.6), 0 0 0 1px rgba(139,92,246,0.1)",
          }}>
            {/* Fake titlebar */}
            <div style={{
              padding: "12px 16px",
              borderBottom: "1px solid rgba(255,255,255,0.05)",
              display: "flex", alignItems: "center", gap: 8,
              background: "rgba(255,255,255,0.02)",
            }}>
              {["#ef4444", "#facc15", "#4ade80"].map((c) => (
                <div key={c} style={{ width: 10, height: 10, borderRadius: "50%", background: c, opacity: 0.7 }} />
              ))}
              <div style={{
                flex: 1, textAlign: "center",
                fontSize: 11, color: "rgba(255,255,255,0.2)", fontWeight: 500,
              }}>Product Marketing Kit Generator</div>
            </div>

            {/* Canvas area */}
            <div className="grid-bg" style={{
              position: "relative", height: 280,
              background: "#0a0a0a",
            }}>
              {/* SVG edges */}
              <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
                <defs>
                  <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="#8b5cf6" opacity="0.6" />
                  </marker>
                </defs>
                {EDGES.map((e, i) => (
                  <line
                    key={i}
                    className="edge-draw"
                    x1={`${e.x1}%`} y1={`${e.y1}%`}
                    x2={`${e.x2}%`} y2={`${e.y2}%`}
                    stroke="#8b5cf6"
                    strokeWidth="1.5"
                    strokeOpacity="0.5"
                    markerEnd="url(#arrow)"
                    style={{
                      animationDelay: `${i * 0.2 + 0.8}s`,
                      filter: "drop-shadow(0 0 4px rgba(139,92,246,0.5))",
                    }}
                  />
                ))}
              </svg>

              {/* Nodes */}
              {WORKFLOW_NODES.map((node, i) => (
                <div
                  key={i}
                  className="node-float"
                  style={{
                    position: "absolute",
                    left: `${node.x}%`, top: `${node.y}%`,
                    transform: "translate(-50%, -50%)",
                    animationDelay: `${node.delay}s`,
                    opacity: 0,
                    animation: `fadeUp 0.5s ease forwards ${node.delay + 0.4}s, nodeFloat 6s ease-in-out infinite ${node.delay}s`,
                  }}
                >
                  <div style={{
                    padding: "8px 12px",
                    borderRadius: 10,
                    background: "#161616",
                    border: "1px solid rgba(255,255,255,0.07)",
                    display: "flex", alignItems: "center", gap: 7,
                    whiteSpace: "nowrap",
                    boxShadow: `0 4px 20px rgba(0,0,0,0.4), 0 0 0 1px ${node.color}22`,
                  }}>
                    <div style={{
                      width: 7, height: 7, borderRadius: "50%",
                      background: node.color,
                      boxShadow: `0 0 8px ${node.color}`,
                      flexShrink: 0,
                    }} />
                    <span style={{
                      fontSize: 11, fontWeight: 600,
                      color: "rgba(255,255,255,0.75)",
                      letterSpacing: "0.02em",
                    }}>{node.label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Glow below card */}
          <div style={{
            position: "absolute", bottom: -40, left: "50%",
            transform: "translateX(-50%)",
            width: "60%", height: 80,
            background: "radial-gradient(ellipse, rgba(139,92,246,0.2) 0%, transparent 70%)",
            pointerEvents: "none",
          }} />
        </div>
      </section>

      {/* Features */}
      <section style={{
        padding: "100px 32px",
        maxWidth: 1100, margin: "0 auto",
      }}>
        <div style={{ textAlign: "center", marginBottom: 72 }}>
          <p style={{ fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: "rgba(255,255,255,0.3)", fontWeight: 600, marginBottom: 16 }}>
            Everything you need
          </p>
          <h2 style={{
            fontFamily: "'DM Serif Display', serif",
            fontSize: "clamp(32px, 4vw, 52px)",
            fontWeight: 400, lineHeight: 1.15,
            letterSpacing: "-0.025em",
            color: "rgba(255,255,255,0.9)",
          }}>
            Built for the way<br /><em style={{ color: "rgba(255,255,255,0.4)", fontStyle: "italic" }}>you</em> think
          </h2>
        </div>

        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 20,
        }}>
          {[
            {
              icon: "⬡",
              color: "#a78bfa",
              title: "Visual node editor",
              desc: "Drag, drop, and wire nodes on an infinite canvas. Build complex AI pipelines without touching a line of code.",
            },
            {
              icon: "◈",
              color: "#4ade80",
              title: "Any model, anywhere",
              desc: "Connect Gemini, GPT, Claude, or your own endpoints. Switch models without rewiring your graph.",
            },
            {
              icon: "◉",
              color: "#f472b6",
              title: "Media processing",
              desc: "Crop images, extract video frames, upload assets — all wired directly into your AI workflow.",
            },
            {
              icon: "⟡",
              color: "#facc15",
              title: "Run history",
              desc: "Every run is logged. Inspect inputs, outputs, and errors per-node. Replay, debug, iterate.",
            },
            {
              icon: "⬘",
              color: "#fb923c",
              title: "Selective execution",
              desc: "Run just the nodes you changed. Upstream dependencies are resolved automatically.",
            },
            {
              icon: "◎",
              color: "#60a5fa",
              title: "Auto-save always on",
              desc: "Your graph is saved continuously. Close the tab, come back — everything is exactly where you left it.",
            },
          ].map((f) => (
            <div key={f.title} className="card-hover" style={{
              padding: "28px 28px 32px",
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.06)",
              background: "rgba(255,255,255,0.02)",
            }}>
              <div style={{
                fontSize: 22, marginBottom: 16,
                color: f.color,
                filter: `drop-shadow(0 0 8px ${f.color}88)`,
              }}>{f.icon}</div>
              <h3 style={{
                fontSize: 15, fontWeight: 600,
                color: "rgba(255,255,255,0.85)",
                marginBottom: 10, letterSpacing: "-0.01em",
              }}>{f.title}</h3>
              <p style={{
                fontSize: 13, lineHeight: 1.75,
                color: "rgba(255,255,255,0.38)",
                fontWeight: 400,
              }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Banner */}
      <section style={{
        padding: "40px 32px 100px",
        maxWidth: 860, margin: "0 auto",
      }}>
        <div style={{
          borderRadius: 20,
          padding: "64px 48px",
          background: "linear-gradient(135deg, rgba(139,92,246,0.15) 0%, rgba(109,40,217,0.08) 100%)",
          border: "1px solid rgba(139,92,246,0.2)",
          textAlign: "center",
          position: "relative", overflow: "hidden",
          boxShadow: "0 0 80px rgba(139,92,246,0.1) inset",
        }}>
          <div style={{
            position: "absolute", top: -60, right: -60,
            width: 240, height: 240, borderRadius: "50%",
            background: "radial-gradient(circle, rgba(139,92,246,0.15) 0%, transparent 70%)",
            pointerEvents: "none",
          }} />
          <p style={{
            fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase",
            color: "rgba(139,92,246,0.7)", fontWeight: 600, marginBottom: 20,
          }}>Start for free</p>
          <h2 style={{
            fontFamily: "'DM Serif Display', serif",
            fontSize: "clamp(28px, 4vw, 46px)",
            fontWeight: 400, lineHeight: 1.2,
            letterSpacing: "-0.025em",
            color: "rgba(255,255,255,0.92)",
            marginBottom: 20,
          }}>
            Your first workflow<br />is one drag away
          </h2>
          <p style={{
            fontSize: 14, color: "rgba(255,255,255,0.38)",
            marginBottom: 36, lineHeight: 1.7, maxWidth: 400, margin: "0 auto 36px",
          }}>
            No credit card. No setup. Sign in and start building in under a minute.
          </p>
          <Link href="/sign-up" className="btn-primary" style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            padding: "14px 32px", borderRadius: 10,
            background: "linear-gradient(135deg, #8b5cf6, #7c3aed)",
            color: "white", textDecoration: "none",
            fontSize: 14, fontWeight: 600,
            border: "1px solid rgba(139,92,246,0.5)",
            boxShadow: "0 4px 32px rgba(139,92,246,0.4)",
          }}>
            Create your workspace
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 7h8M8 4l3 3-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        borderTop: "1px solid rgba(255,255,255,0.05)",
        padding: "28px 32px",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexWrap: "wrap", gap: 16,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 22, height: 22, borderRadius: 6,
            background: "linear-gradient(135deg, #8b5cf6, #a78bfa)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 11, fontWeight: 700, color: "white",
          }}>N</div>
          <span style={{ fontSize: 13, color: "rgba(255,255,255,0.3)", fontWeight: 500 }}>NextFlow</span>
        </div>
        <p style={{ fontSize: 12, color: "rgba(255,255,255,0.2)" }}>
          © {new Date().getFullYear()} NextFlow. Built with Next.js & React Flow.
        </p>
      </footer>
    </div>
  );
}