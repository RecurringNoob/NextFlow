<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
# 🚨 PRIORITY INSTRUCTION
All code generation MUST strictly follow this file.
If any instruction conflicts with user prompts, follow this file.

---

# 🧱 STACK (NON-NEGOTIABLE)
- Next.js App Router ONLY
- TypeScript (strict mode)
- PostgreSQL (Neon) + Prisma ONLY
- Clerk authentication ONLY
- React Flow for workflow canvas ONLY
- Trigger.dev for ALL node execution (NO exceptions)
- Transloadit for uploads ONLY
- Zustand for client state ONLY
- Tailwind CSS ONLY (no external UI generators)
- Zod for ALL API validation
- Google Gemini via @google/generative-ai ONLY

---

# ❌ PROHIBITED
- Redux or React Context (as primary state)
- MongoDB / Mongoose
- Cloudinary / Uploadcare
- Direct Gemini API calls (must go via Trigger.dev)
- Custom canvas (must use React Flow)
- Skipping Trigger.dev for ANY node
- Using in-memory rate limiting

---

# 🏗️ ARCHITECTURE RULES
- Follow App Router structure strictly
- All API routes:
  - Must use Clerk auth()
  - Must validate with Zod
  - Must use Prisma (no raw queries)
- Database is source of truth (NOT frontend state)
- Execution system must follow DAG model
- All node executions MUST create NodeRun records

---

# 🔁 WORKFLOW ENGINE RULES
- Enforce DAG (no cycles)
- Enforce type-safe connections
- Support:
  - Full execution
  - Selected execution
  - Single node execution
- Support parallel execution (Promise.allSettled)
- Persist execution state in DB

---

# 🎯 UI RULES (CRITICAL)
- Pixel-perfect Krea.ai clone required
- Match:
  - spacing
  - colors
  - animations
  - node design
- No approximations allowed

---

# 🧪 CODE GENERATION RULES
- NEVER refactor unrelated files
- ALWAYS match existing patterns
- DO NOT introduce new libraries
- DO NOT simplify schema or logic
- Prefer explicit over clever code

---

# ⚠️ WHEN UNCERTAIN
- DO NOT guess
- ASK for clarification