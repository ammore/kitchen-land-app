import { NextRequest, NextResponse } from 'next/server';
import { buildMealPlanUserPrompt, MEAL_PLAN_MODEL, MEAL_PLAN_SYSTEM_PROMPT } from '@/shared';
import type { MealPlanGenerationInput, MealPlanAIResponse } from '@/shared';
import { generateJsonWithGemini } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    const input: MealPlanGenerationInput = await req.json();
    const userPrompt = buildMealPlanUserPrompt(input);

    const cleanText = await generateJsonWithGemini({
      model: process.env.GEMINI_MODEL || MEAL_PLAN_MODEL,
      systemInstruction: MEAL_PLAN_SYSTEM_PROMPT,
      contents: userPrompt,
      maxOutputTokens: 4096,
    });

    let mealPlan: MealPlanAIResponse;
    try {
      mealPlan = JSON.parse(cleanText);
    } catch {
      throw new Error(
        `AI returned a response that couldn't be parsed as JSON. First 200 chars: ${cleanText.slice(0, 200)}`
      );
    }

    if (!mealPlan.days || mealPlan.days.length !== 7) {
      throw new Error(
        `Invalid meal plan structure: expected 7 days, got ${mealPlan.days?.length ?? 0}`
      );
    }

    return NextResponse.json(mealPlan);
  } catch (error) {
    console.error('Meal plan generation error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate meal plan.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
