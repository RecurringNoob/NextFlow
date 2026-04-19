# NextFlow

A dark-themed visual AI workflow builder inspired by Krea.ai. Drag, connect, and run AI pipelines using an intuitive node-based canvas — no code required.


## Features

- **Visual node canvas** — drag and drop nodes, connect them with typed edges, and build complex AI pipelines visually
- **LLM integration** — run Gemini models (2.5 Flash, 2.5 Pro, 2.5 Flash-Lite) with system prompts and multimodal image inputs
- **Media processing** — upload images/videos, crop images with FFmpeg, extract frames from video
- **Async execution** — workflows run in the background via Trigger.dev with real-time status polling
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
| File uploads | Transloadit |
| Media | FFmpeg 7 (via Trigger.dev build extension) |
| Deployment | Vercel |

## Node Types

| Node | Description |
|---|---|
| **Text** | Static text input — feeds into LLM prompts or other nodes |
| **LLM** | Run any Gemini model with system prompt, user message, and optional images |
| **Upload Image** | Upload JPG/PNG/WebP to Transloadit CDN |
| **Upload Video** | Upload MP4/MOV/WebM to Transloadit CDN |
| **Crop Image** | FFmpeg-powered percentage-based image cropping |
| **Extract Frame** | Extract a frame from video at a timestamp or percentage |
| **Output** | Display final pipeline output |

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database (Neon recommended)
- Clerk account
- Google AI Studio API key
- Trigger.dev account
- Transloadit account

### Installation

```bash
git clone https://github.com/your-username/nextflow.git
cd nextflow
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

# Transloadit
TRANSLOADIT_KEY=
TRANSLOADIT_SECRET=
```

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
    └── upload/                     # Transloadit file upload

lib/
├── execution/
│   ├── trigger-tasks/              # orchestrator, llm, crop-image, extract-frame
│   ├── engine.ts                   # Local execution engine (dev/testing)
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

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
