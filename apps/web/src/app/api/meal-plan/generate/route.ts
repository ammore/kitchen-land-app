import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { buildMealPlanUserPrompt, MEAL_PLAN_MODEL, MEAL_PLAN_SYSTEM_PROMPT } from '@/shared';
import type { MealPlanGenerationInput, MealPlanAIResponse } from '@/shared';

export async function POST(req: NextRequest) {
  try {
    const input: MealPlanGenerationInput = await req.json();

    const userPrompt = buildMealPlanUserPrompt(input);

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await anthropic.messages.create({
      model: MEAL_PLAN_MODEL,
      max_tokens: 4096,
      system: [
        {
          type: 'text',
          text: MEAL_PLAN_SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [{ role: 'user', content: userPrompt }],
    });

    const rawText = message.content[0].type === 'text' ? message.content[0].text : '';
    const cleanText = rawText.replace(/```json|```/g, '').trim();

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
