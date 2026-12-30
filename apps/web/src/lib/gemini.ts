import { GoogleGenAI, type ContentListUnion } from '@google/genai';

export const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not set.');
  }
  return new GoogleGenAI({ apiKey });
}

export async function generateJsonWithGemini(options: {
  model?: string;
  systemInstruction: string;
  contents: ContentListUnion;
  maxOutputTokens?: number;
}): Promise<string> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: options.model || DEFAULT_GEMINI_MODEL,
    contents: options.contents,
    config: {
      systemInstruction: options.systemInstruction,
      responseMimeType: 'application/json',
      ...(options.maxOutputTokens ? { maxOutputTokens: options.maxOutputTokens } : {}),
    },
  });

  const rawText = response.text ?? '';
  return rawText.replace(/```json|```/g, '').trim();
}
