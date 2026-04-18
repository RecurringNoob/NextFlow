// lib/execution/trigger-tasks/llm.ts
import { task } from "@trigger.dev/sdk";
import { GoogleGenerativeAI, Part } from "@google/generative-ai";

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

    const model = genAI.getGenerativeModel({
      model: payload.model ?? "gemini-1.5-flash",
      ...(payload.systemPrompt
        ? { systemInstruction: payload.systemPrompt }
        : {}),
    });

    const parts: Part[] = [{ text: payload.userMessage }];

    // ✅ Handle image inputs properly
    if (payload.images?.length) {
      for (const imageUrl of payload.images) {
        if (!imageUrl) continue;
        // Fetch image and convert to base64 inline data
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