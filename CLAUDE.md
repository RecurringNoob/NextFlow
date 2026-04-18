@AGENTS.md
# 📌 PROJECT: NextFlow

## 🎯 Goal
Build a pixel-perfect clone of Krea.ai workflow builder focused on LLM workflows.

---

## 🧩 CORE FEATURES
- React Flow workflow canvas
- 6 node types:
  - Text
  - Upload Image
  - Upload Video
  - LLM
  - Crop Image
  - Extract Frame
- Trigger.dev execution engine
- Workflow history with node-level logs
- Parallel DAG execution
- Inline LLM output display

---

## 🏗️ ARCHITECTURE
- Frontend: Next.js App Router + React Flow + Zustand
- Backend: Next.js API routes
- DB: PostgreSQL (Neon) + Prisma
- Auth: Clerk
- Execution: Trigger.dev (ALL nodes)
- Uploads: Transloadit
- Processing: FFmpeg (via Trigger.dev)

---

## ⚡ EXECUTION MODEL
- Every node = Trigger.dev task
- Orchestrator:
  - resolves DAG
  - executes in phases
  - supports parallel execution
- Node outputs stored in DB immediately
- Frontend polls run status

---

## 📊 DATABASE MODELS
- User
- Workflow
- WorkflowRun
- NodeRun
- NodeOutputCache
- WebhookEvent

---

## 🔐 AUTH RULES
- All routes protected except:
  - /sign-in
  - /sign-up
  - /api/webhook/*
- Always filter DB queries by userId

---

## 🚨 CRITICAL CONSTRAINTS
- No direct LLM execution (must use Trigger.dev)
- No in-memory state for execution
- No schema simplification
- Must support idempotency
- Must support rate limiting via PostgreSQL

---

## 📍 CURRENT PHASE
Phase 1: Foundation & Persistence

### Completed
- Next.js setup
- Folder structure
- Partial auth setup

### Remaining
- Prisma schema
- Clerk webhook sync
- Middleware
- API base layer