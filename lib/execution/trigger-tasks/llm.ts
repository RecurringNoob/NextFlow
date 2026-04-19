// lib/execution/trigger-tasks/llm.ts
import { task } from "@trigger.dev/sdk";
import { GoogleGenerativeAI, Part } from "@google/generative-ai";

// Mapping of deprecated/invalid models to their replacements
const MODEL_ALIASES: Record<string, string> = {
  "gemini-2.0-flash":      "gemini-2.5-flash",
  "gemini-2.0-flash-lite": "gemini-2.5-flash-lite",
  "gemini-1.5-flash":      "gemini-2.5-flash",
  "gemini-1.5-pro":        "gemini-2.5-pro",
  "gemini-1.0-pro":        "gemini-2.5-flash",
};

const VALID_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
];

function resolveModel(model: string): string {
  if (MODEL_ALIASES[model]) return MODEL_ALIASES[model];
  if (VALID_MODELS.includes(model)) return model;
  return "gemini-2.5-flash"; // safe default
}

export const llmTask = task({
  id: "llm-task",

  run: async (payload: {
    model: string;
    systemPrompt?: string;
    userMessage: string;
    images?: string[];
  }): Promise<string> => {
    const genAI = new GoogleGenerativeAI(
      process.env.GOOGLE_GENERATIVE_AI_API_KEY!
    );

    const resolvedModel = resolveModel(payload.model ?? "gemini-2.0-flash");

    const model = genAI.getGenerativeModel({
      model: resolvedModel,
      ...(payload.systemPrompt
        ? { systemInstruction: payload.systemPrompt }
        : {}),
    });

    const parts: Part[] = [{ text: payload.userMessage }];

    if (payload.images?.length) {
      for (const imageUrl of payload.images) {
        if (!imageUrl) continue;
        const res = await fetch(imageUrl);
        const buffer = await res.arrayBuffer();
        const base64 = Buffer.from(buffer).toString("base64");
        const mimeType = res.headers.get("content-type") ?? "image/jpeg";
        parts.push({ inlineData: { data: base64, mimeType } });
      }
    }

    const result = await model.generateContent(parts);
    return result.response.text();
  },
});