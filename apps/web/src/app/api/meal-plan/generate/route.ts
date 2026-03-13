import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { buildMealPlanUserPrompt, MEAL_PLAN_SYSTEM_PROMPT } from '@kitchen-land/shared';
import type { MealPlanGenerationInput, MealPlanAIResponse } from '@kitchen-land/shared';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function POST(req: NextRequest) {
  try {
    const input: MealPlanGenerationInput = await req.json();

    const userPrompt = buildMealPlanUserPrompt(input);

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system: MEAL_PLAN_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    });

    const rawText = message.content[0].type === 'text' ? message.content[0].text : '';

    // Strip any accidental markdown fences
    const cleanText = rawText.replace(/```json|```/g, '').trim();

    const mealPlan: MealPlanAIResponse = JSON.parse(cleanText);

    // Validate structure
    if (!mealPlan.days || mealPlan.days.length !== 7) {
      throw new Error('Invalid meal plan structure: expected 7 days');
    }

    return NextResponse.json(mealPlan);
  } catch (error) {
    console.error('Meal plan generation error:', error);
    return NextResponse.json(
      { error: 'Failed to generate meal plan. Please try again.' },
      { status: 500 }
    );
  }
}
