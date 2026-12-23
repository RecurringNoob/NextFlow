import { prisma } from "./prisma";

/**
 * Product Marketing Kit Generator — Sample Workflow
 *
 * Topology (two parallel branches converging at LLM #2):
 *
 * Branch A (image processing):
 *   upload-image  →  crop-image  →  llm-1
 *   text-system-1 ↗ (system_prompt)
 *   text-user-1   ↗ (user_message)
 *
 * Branch B (video processing):
 *   upload-video  →  extract-frame
 *
 * Convergence:
 *   text-system-2  →  llm-2 (system_prompt)
 *   llm-1          →  llm-2 (user_message)
 *   crop-image     →  llm-2 (images)
 *   extract-frame  →  llm-2 (images)
 *
 * Execution waves:
 *   Wave 1: upload-image, upload-video, text-system-1, text-user-1, text-system-2
 *   Wave 2: crop-image, extract-frame
 *   Wave 3: llm-1
 *   Wave 4: llm-2
 */

const NODES = [
  // ── Branch A ────────────────────────────────────────────────────────────────

  {
    id: "upload-image",
    type: "UPLOAD_IMAGE",
    label: "Product Photo",
    config: {
      imageUrl: "",
      fileName: "",
      position: { x: 60, y: 160 },
    },
  },

  {
    id: "crop-image",
    type: "CROP_IMAGE",
    label: "Center Crop",
    config: {
      imageUrl: "",
      xPercent: "10",
      yPercent: "10",
      widthPercent: "80",
      heightPercent: "80",
      position: { x: 340, y: 160 },
    },
  },

  {
    id: "text-system-1",
    type: "TEXT",
    label: "System Prompt A",
    config: {
      text: "You are a professional marketing copywriter specialising in product descriptions. Write compelling, benefit-driven copy that highlights unique features and speaks directly to the target customer.",
      position: { x: 60, y: 360 },
    },
  },

  {
    id: "text-user-1",
    type: "TEXT",
    label: "Product Details",
    config: {
      text: "Product: Premium Wireless Headphones. Key features: 40-hour battery, active noise cancellation, foldable design, USB-C charging. Target audience: remote workers and commuters. Price point: mid-range premium.",
      position: { x: 60, y: 520 },
    },
  },

  {
    id: "llm-1",
    type: "LLM",
    label: "Product Description",
    config: {
      model: "gemini-3.8-flash",
      systemPrompt: "",
      userMessage: "",
      position: { x: 620, y: 280 },
    },
  },

  // ── Branch B ────────────────────────────────────────────────────────────────

  {
    id: "upload-video",
    type: "UPLOAD_VIDEO",
    label: "Demo Video",
    config: {
      videoUrl: "",
      fileName: "",
      position: { x: 60, y: 720 },
    },
  },

  {
    id: "extract-frame",
    type: "EXTRACT_FRAME",
    label: "Mid-point Frame",
    config: {
      videoUrl: "",
      timestamp: "50%",
      position: { x: 340, y: 720 },
    },
  },

  // ── Convergence ─────────────────────────────────────────────────────────────

  {
    id: "text-system-2",
    type: "TEXT",
    label: "System Prompt B",
    config: {
      text: "You are a social media marketing expert. Write a single punchy tweet (max 280 characters) that promotes this product. Include 1-2 relevant emojis, a clear value proposition, and a subtle call to action. No hashtags.",
      position: { x: 620, y: 560 },
    },
  },

  {
    id: "llm-2",
    type: "LLM",
    label: "Tweet Generator",
    config: {
      model: "gemini-3.8-flash",
      systemPrompt: "",
      userMessage: "",
      position: { x: 940, y: 420 },
    },
  },
];

const EDGES = [
  // ── Branch A: image pipeline ─────────────────────────────────────────────

  // upload-image.output → crop-image.image_url
  {
    id: "e-upload-image-to-crop",
    source: "upload-image",
    sourceHandle: "output",
    target: "crop-image",
    targetHandle: "image_url",
  },

  // text-system-1.output → llm-1.system_prompt
  {
    id: "e-text-system1-to-llm1",
    source: "text-system-1",
    sourceHandle: "output",
    target: "llm-1",
    targetHandle: "system_prompt",
  },

  // text-user-1.output → llm-1.user_message
  {
    id: "e-text-user1-to-llm1",
    source: "text-user-1",
    sourceHandle: "output",
    target: "llm-1",
    targetHandle: "user_message",
  },

  // crop-image.output → llm-1.images
  {
    id: "e-crop-to-llm1-images",
    source: "crop-image",
    sourceHandle: "output",
    target: "llm-1",
    targetHandle: "images",
  },

  // ── Branch B: video pipeline ─────────────────────────────────────────────

  // upload-video.output → extract-frame.video_url
  {
    id: "e-upload-video-to-extract",
    source: "upload-video",
    sourceHandle: "output",
    target: "extract-frame",
    targetHandle: "video_url",
  },

  // ── Convergence: llm-2 ───────────────────────────────────────────────────

  // text-system-2.output → llm-2.system_prompt
  {
    id: "e-text-system2-to-llm2",
    source: "text-system-2",
    sourceHandle: "output",
    target: "llm-2",
    targetHandle: "system_prompt",
  },

  // llm-1.output → llm-2.user_message  (product description feeds the tweet)
  {
    id: "e-llm1-to-llm2-message",
    source: "llm-1",
    sourceHandle: "output",
    target: "llm-2",
    targetHandle: "user_message",
  },

  // crop-image.output → llm-2.images  (cropped product photo)
  {
    id: "e-crop-to-llm2-images",
    source: "crop-image",
    sourceHandle: "output",
    target: "llm-2",
    targetHandle: "images",
  },

  // extract-frame.output → llm-2.images  (video frame — multi-image array)
  {
    id: "e-extract-to-llm2-images",
    source: "extract-frame",
    sourceHandle: "output",
    target: "llm-2",
    targetHandle: "images",
  },
];

const SAMPLE_GRAPH = { nodes: NODES, edges: EDGES };

export async function seedSampleWorkflow(userId: string) {
  return prisma.workflow.upsert({
    where: { userId_name: { userId, name: "Product Marketing Kit Generator" } },
    update: {
      // Re-seed the graph on every update so the sample always reflects
      // the latest node layout, even after code changes.
      graph: SAMPLE_GRAPH,
    },
    create: {
      userId,
      name: "Product Marketing Kit Generator",
      description:
        "Demonstrates all 6 node types with parallel execution and convergence. Upload a product photo and demo video to generate a tweet-length marketing post.",
      graph: SAMPLE_GRAPH,
    },
  });
}