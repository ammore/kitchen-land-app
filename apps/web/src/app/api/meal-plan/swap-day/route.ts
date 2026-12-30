import { NextRequest, NextResponse } from 'next/server';
import { buildSwapDayUserPrompt, MEAL_PLAN_MODEL, SWAP_DAY_SYSTEM_PROMPT } from '@/shared';
import type { SwapDayInput, MealPlanAIDayOutput } from '@/shared';
import { generateJsonWithGemini } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    const input: SwapDayInput = await req.json();
    const userPrompt = buildSwapDayUserPrompt(input);

    const cleanText = await generateJsonWithGemini({
      model: process.env.GEMINI_MODEL || MEAL_PLAN_MODEL,
      systemInstruction: SWAP_DAY_SYSTEM_PROMPT,
      contents: userPrompt,
      maxOutputTokens: 1500,
    });

    let suggestion: MealPlanAIDayOutput;
    try {
      suggestion = JSON.parse(cleanText);
    } catch {
      throw new Error(
        `AI returned a response that couldn't be parsed as JSON. First 200 chars: ${cleanText.slice(0, 200)}`
      );
    }

    if (!suggestion.day || !suggestion.meal_name) {
      throw new Error('AI response missing required fields (day, meal_name).');
    }

    return NextResponse.json(suggestion);
  } catch (error) {
    console.error('Meal plan swap-day error:', error);
    const message = error instanceof Error ? error.message : 'Failed to suggest swap.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
