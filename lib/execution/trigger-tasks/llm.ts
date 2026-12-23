// lib/execution/trigger-tasks/llm.ts
import { task } from "@trigger.dev/sdk";
import { GoogleGenAI, type Part } from "@google/genai";
import { prisma } from "@/lib/prisma";
import { fetchStoredFile } from "@/lib/safe-fetch";

// Older model IDs saved in existing workflows, mapped to current ones
const MODEL_ALIASES: Record<string, string> = {
  "gemini-2.5-flash":      "gemini-3.8-flash",
  "gemini-2.5-flash-lite": "gemini-3.5-flash-lite",
  "gemini-2.5-pro":        "gemini-3.8-flash",
  "gemini-2.0-flash":      "gemini-3.8-flash",
  "gemini-2.0-flash-lite": "gemini-3.5-flash-lite",
  "gemini-1.5-flash":      "gemini-3.8-flash",
  "gemini-1.5-pro":        "gemini-3.8-flash",
  "gemini-1.0-pro":        "gemini-3.8-flash",
};

const VALID_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

export function resolveModel(model: string): string {
  if (MODEL_ALIASES[model]) return MODEL_ALIASES[model];
  if (VALID_MODELS.includes(model)) return model;
  return "gemini-3.8-flash"; // safe default
}

// How often partial text is saved while the model is responding
const PROGRESS_INTERVAL_MS = 700;

export const llmTask = task({
  id: "llm-task",

  run: async (payload: {
    model: string;
    systemPrompt?: string;
    userMessage: string;
    images?: string[];
    progress?: { workflowRunId: string; nodeId: string };
  }): Promise<{ text: string; tokensUsed: number | null; durationMs: number }> => {
    const startedAt = Date.now();
    const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY! });

    const parts: Part[] = [{ text: payload.userMessage }];

    for (const imageUrl of payload.images ?? []) {
      if (!imageUrl) continue;
      const res = await fetchStoredFile(imageUrl);
      const data = Buffer.from(await res.arrayBuffer()).toString("base64");
      const mimeType = res.headers.get("content-type") ?? "image/jpeg";
      parts.push({ inlineData: { data, mimeType } });
    }

    const stream = await ai.models.generateContentStream({
      model: resolveModel(payload.model ?? ""),
      contents: [{ role: "user", parts }],
      config: payload.systemPrompt
        ? { systemInstruction: payload.systemPrompt }
        : undefined,
    });

    let text = "";
    let tokensUsed: number | null = null;
    let lastSaved = 0;

    for await (const chunk of stream) {
      text += chunk.text ?? "";
      tokensUsed = chunk.usageMetadata?.totalTokenCount ?? tokensUsed;

      if (payload.progress && text && Date.now() - lastSaved >= PROGRESS_INTERVAL_MS) {
        lastSaved = Date.now();
        // A failed progress update must not fail the model call
        await prisma.nodeRun
          .updateMany({
            where: { ...payload.progress, status: "RUNNING" },
            data: { outputs: { value: text } },
          })
          .catch((err: unknown) => console.warn("Progress update failed:", err));
      }
    }

    // A blocked or empty response should fail, not be cached as a result
    if (!text) throw new Error("The model returned no text");

    return { text, tokensUsed, durationMs: Date.now() - startedAt };
  },
});
