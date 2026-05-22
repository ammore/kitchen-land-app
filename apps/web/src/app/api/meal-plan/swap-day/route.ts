import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { buildSwapDayUserPrompt, MEAL_PLAN_MODEL, SWAP_DAY_SYSTEM_PROMPT } from '@/shared';
import type { SwapDayInput, MealPlanAIDayOutput } from '@/shared';

export async function POST(req: NextRequest) {
  try {
    const input: SwapDayInput = await req.json();

    const userPrompt = buildSwapDayUserPrompt(input);

    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await anthropic.messages.create({
      model: MEAL_PLAN_MODEL,
      max_tokens: 1024,
      system: [
        {
          type: 'text',
          text: SWAP_DAY_SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [{ role: 'user', content: userPrompt }],
    });

    const rawText = message.content[0].type === 'text' ? message.content[0].text : '';
    const cleanText = rawText.replace(/```json|```/g, '').trim();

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
