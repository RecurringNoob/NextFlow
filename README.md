# NextFlow

A dark-themed visual AI workflow builder inspired by Krea.ai. Drag, connect, and run AI pipelines using an intuitive node-based canvas — no code required.

**Re-running a workflow only executes the nodes whose inputs changed.**

<!-- Record a demo, save it as public/demo.gif, then uncomment:
![NextFlow demo](public/demo.gif)
-->

## How it works

```mermaid
flowchart LR
  UI[Canvas] -->|run| API[Next.js API]
  API --> DB[(Postgres)]
  API --> O[Trigger.dev orchestrator]
  O -->|cache hit| DB
  O -->|cache miss| T[LLM / crop / frame tasks]
  T --> G[Gemini]
  T --> C[Cloudinary]
  O -->|node status| DB
  UI -->|polls every second| API
```

## Features

- **Visual node canvas** — drag and drop nodes, connect them with typed edges, and build complex AI pipelines visually
- **LLM integration** — run Gemini models (3.8 Flash, 3.5 Flash-Lite) with system prompts and multimodal image inputs
- **Media processing** — upload images/videos, crop images with FFmpeg, extract frames from video
- **Async execution** — workflows run in the background via Trigger.dev
- **Live node status** — each node shows waiting, running, done or failed
- **Output caching** — LLM, crop and frame results are reused for 7 days when inputs match
- **Token counts and timing** — shown on each LLM node
- **Parallel branches** — independent nodes run at the same time
- **Streaming** — LLM text appears while the model is responding
- **Templates** — including a side-by-side model comparison
- **Direct uploads** — the browser sends files straight to Cloudinary
- **Run limits** — 5 runs per minute, 100 per day, 30 nodes per run
- **Run history** — view past runs, node outputs, errors, and execution time in the right sidebar
- **Auto-save** — canvas changes are debounced and saved automatically
- **Undo/redo** — full history stack with ⌘Z / ⌘⇧Z support
- **Tool modes** — pointer, grab, scissors, magic selection, and copy/duplicate modes
- **Type-safe connections** — handles validate compatible types (text, image, video, number) before connecting
- **Dashboard** — create, rename, duplicate, export, import, and delete workflows

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, TypeScript) |
| Canvas | React Flow |
| Auth | Clerk |
| Database | Neon PostgreSQL + Prisma |
| Task runner | Trigger.dev v4 |
| LLM | Google Gemini API |
| File uploads | Cloudinary |
| Media | FFmpeg 7 (via Trigger.dev build extension) |
| Deployment | Vercel |

## Node Types

| Node | Description |
|---|---|
| **Text** | Static text input — feeds into LLM prompts or other nodes |
| **LLM** | Run a Gemini model with system prompt, user message, and optional images |
| **Upload Image** | Upload JPG/PNG/WebP to Cloudinary |
| **Upload Video** | Upload MP4/MOV/WebM to Cloudinary |
| **Crop Image** | FFmpeg-powered percentage-based image cropping |
| **Extract Frame** | Extract a frame from video at a timestamp or percentage |
| **Output** | Display final pipeline output |

## Getting Started

### Prerequisites

- Node.js 20.9+
- PostgreSQL database (Neon recommended)
- Clerk account
- Google AI Studio API key
- Trigger.dev account
- Cloudinary account

### Installation

```bash
git clone https://github.com/RecurringNoob/NextFlow.git
cd NextFlow
npm install
```

### Environment Variables

Create a `.env` file in the root:

```env
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SECRET=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up

# Database (Neon)
DATABASE_URL=postgresql://...?sslmode=require&connect_timeout=30

# Google Gemini
GOOGLE_GENERATIVE_AI_API_KEY=

# Trigger.dev
TRIGGER_SECRET_KEY=

# Cloudinary
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=   # server only
```

Copy these from your Cloudinary dashboard.
Set them locally, in Vercel and in Trigger.dev.

### Database Setup

```bash
npx prisma db push
```

### Development

You need two terminals running simultaneously:

```bash
# Terminal 1 — Next.js dev server
npm run dev

# Terminal 2 — Trigger.dev worker
npx trigger.dev@latest dev
```

Open [http://localhost:3000](http://localhost:3000)

## Tests

```bash
npm test
```

## Project Structure

```
app/
├── page.tsx                        # Landing page
├── dashboard/
│   ├── layout.tsx                  # Auth guard + user seeding
│   └── page.tsx                    # Workflow dashboard
├── workflow/[id]/
│   ├── page.tsx                    # Editor entry point
│   └── components/
│       ├── Canvas.tsx              # React Flow canvas
│       ├── EditorLayout.tsx        # 3-panel shell
│       ├── TopBar.tsx
│       ├── LeftSidebar.tsx         # Node picker
│       ├── BottomToolbar.tsx       # Tool modes + run button
│       ├── RightSidebar.tsx        # Run history
│       └── nodes/                  # All node components
└── api/
    ├── workflows/                  # CRUD + run trigger
    ├── runs/                       # Status polling + results
    └── upload/sign/                # Signed upload parameters

lib/
├── execution/
│   ├── trigger-tasks/              # orchestrator, llm, crop-image, extract-frame
│   ├── cache-key.ts                # Output cache keys
│   └── toposort.ts                 # DAG topological sort + cycle detection
├── store/
│   └── useWorkflowStore.ts         # Zustand canvas state
└── validators/                     # Zod schemas
```

## Deployment

### Vercel

1. Push to GitHub
2. Import repo in [vercel.com](https://vercel.com)
3. Add all environment variables
4. Deploy

### Trigger.dev (required for workflow execution)

```bash
npx trigger.dev@latest deploy
```

### Clerk Webhook

Set up a webhook in Clerk dashboard pointing to:
```
https://your-domain.vercel.app/api/webhook/clerk
```

Subscribe to `user.created` and `user.updated` events.

## License

MIT
